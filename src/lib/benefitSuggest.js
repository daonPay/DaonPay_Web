import { useShallow } from 'zustand/react/shallow'
import { benefitApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { useAuth } from '../auth/auth'
import { MATCH, findReceived, judge } from './benefitMatch'
import { appliedOf, useApplied } from './benefitApply'
import { pickProfile, profileQuery, useBenefitProfile } from './benefitProfile'
import { useMyGrants } from './myGrants'
import { amountSentence, expectedOf } from './benefitAmount'

// 홈에 바로 띄울 "지금 신청할 수 있는 지원금"
// 찾기를 하지 않아도 내 상황(나이·사는 곳·집안 형편 + 서버의 회원 맞춤 추천)에 맞는 것 중
// 아직 받지도, 신청하지도 않은 지원금을 받을 가능성이 높은 순서로 골라요.
//   - 이 기기에 나이를 넣었으면: 서버 목록을 내 조건으로 판정 (안 맞는 건 빼요)
//   - 아직 안 넣었으면: 서버가 회원가입 정보로 고른 '회원 맞춤 추천'만 보여 줘요
export function useBenefitSuggestions() {
  const { isLoggedIn, user } = useAuth()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const hasAge = profile.age != null
  const query = profileQuery(profile)
  const list = useApi(qk.benefits(query), () => benefitApi.list(query), { enabled: isLoggedIn && hasAge })
  const rec = useApi(qk.benefitRecommended, () => benefitApi.recommended(), { enabled: isLoggedIn })
  const mine = useMyGrants()
  const applied = useApplied((s) => s.items)
  const grants = mine.data?.grants ?? []
  const recIds = new Set((rec.data ?? []).map((b) => b.serviceId))

  const source = hasAge ? (list.data ?? []) : (rec.data ?? [])
  const items = source
    .filter((it) => !findReceived(grants, it) && !appliedOf(applied, user?.userId, it.serviceId))
    .map((it) => ({ it, j: hasAge ? judge(profile, it) : null, rec: recIds.has(it.serviceId) }))
    .filter((x) => !x.j || x.j.result !== 'NOT_ELIGIBLE')
    .sort((a, b) => (a.j && b.j ? MATCH[a.j.result].order - MATCH[b.j.result].order : 0) || Number(b.rec) - Number(a.rec))

  const loading = isLoggedIn && ((hasAge && list.loading && !list.data) || (!hasAge && rec.loading && !rec.data))
  const readyCount = myAppliedReady(applied, user?.userId)
  return { isLoggedIn, hasAge, profile, items, likely: items.filter((x) => !x.j || x.j.result === 'LIKELY').length, loading, error: hasAge ? list.error : null, readyCount }
}

// 신청서는 만들었지만 아직 안 낸 것
const myAppliedReady = (items, userId) => items.filter((x) => x.userId === (userId ?? null) && x.status === 'READY').length

// 홈 화면 읽어 주기용 한 문장
export function suggestSentence(s) {
  if (!s.isLoggedIn || s.loading) return null
  if (!s.items.length) return s.hasAge ? null : '나이와 사는 곳을 알려 주시면 신청할 수 있는 지원금을 바로 알려 드려요.'
  const first = s.items[0].it
  const e = expectedOf(first, s.profile)
  return `지금 신청할 수 있는 지원금이 ${s.items.length}개 있어요. 가장 먼저 볼 지원금은 ${first.serviceName}이에요. ${amountSentence(e)}`
}
