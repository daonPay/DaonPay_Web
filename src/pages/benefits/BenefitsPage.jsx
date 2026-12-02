import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { benefitApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date, incomeLabel, shortRegion, won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech } from '../../context/settings'
import { MATCH, findReceived, judge } from '../../lib/benefitMatch'
import { pickProfile, profileQuery, useBenefitProfile } from '../../lib/benefitProfile'
import { useMyGrants } from '../../lib/myGrants'
import Icon from '../../components/ui/Icon'
import { Button, Empty, ErrorBox, NeedLogin, Screen, SearchBox, Skeleton } from '../../components/ui/kit'
import { GrantCard } from '../my/FundHistoryPage'
import { BenefitCard } from './WelfarePages'

// 지원금 (한 화면에서 모아 보기)
//   맨 위  : 내 지원금 요약 (쓸 수 있는 돈 · 받은 지원금) → 자세한 쓴 내역은 /my/fund
//   탭 ①  받을 수 있는 : 서버 지원사업 + 내 조건(나이·사는 곳·소득 구간) 판정 + 서버 회원 맞춤 추천
//   탭 ②  받은 지원금  : 내가 받은 지원금 건별 (어떤 지원금인지 · 금액 · 받은 날 · 사용 기한)
//   탭 ③  전체        : 모든 지원사업을 이름으로 찾기
// 지원금을 누르면 /benefits/:id 에서 받는 조건을 조건별로(기준 · 내 정보 · 결과) 보여 줘요.
const TABS = [
  { key: 'eligible', label: '받을 수 있는' },
  { key: 'received', label: '받은 지원금' },
  { key: 'all', label: '전체' },
]

export default function BenefitsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'eligible'
  const setTab = (k) => setParams(k === 'eligible' ? {} : { tab: k }, { replace: true })

  const { isLoggedIn } = useAuth()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const hasAge = profile.age != null
  const query = profileQuery(profile)

  // 받을 수 있는: 사는 곳으로 거른 목록(전국 사업 포함) + 회원 맞춤 추천
  const list = useApi(qk.benefits(query), () => benefitApi.list(query), { enabled: hasAge })
  const rec = useApi(qk.benefitRecommended, () => benefitApi.recommended(), { enabled: isLoggedIn })
  const mine = useMyGrants()
  const grants = mine.data?.grants ?? []

  const recIds = new Set((rec.data ?? []).map((b) => b.serviceId))
  const eligible = (list.data ?? [])
    .map((it) => ({ it, j: judge(profile, it), rec: recIds.has(it.serviceId), received: findReceived(grants, it) }))
    .filter((x) => x.j.result !== 'NOT_ELIGIBLE')
    .sort((a, b) => MATCH[a.j.result].order - MATCH[b.j.result].order || Number(b.rec) - Number(a.rec))
  const likely = eligible.filter((x) => x.j.result === 'LIKELY').length
  const receivedCount = grants.length + (mine.data?.rest > 0 ? 1 : 0)

  const counts = { eligible: hasAge && list.data ? eligible.length : null, received: mine.data ? receivedCount : null, all: null }

  useScreenSpeech(
    sentences(
      '지원금 화면이에요.',
      mine.data && `지금 쓸 수 있는 돈은 ${won(mine.data.fund.balance)}이에요.`,
      tab === 'eligible' &&
        (!hasAge
          ? '나이를 넣으면 받을 수 있는 지원금을 찾아 드려요.'
          : list.data && `받을 가능성이 높은 지원금은 ${likely}개, 확인이 필요한 지원금은 ${eligible.length - likely}개예요.`),
      tab === 'received' && mine.data && (receivedCount ? `받은 지원금은 ${receivedCount}건이에요.` : '아직 받은 지원금이 없어요.'),
      '위의 탭에서 받을 수 있는 지원금, 받은 지원금, 전체 지원금을 골라 볼 수 있어요. 지원금을 누르면 받는 조건을 자세히 보여 드려요.',
    ),
  )

  return (
    <Screen title="지원금" back>
      {isLoggedIn && <Summary state={mine} />}

      <div className="grid grid-cols-3 gap-1 rounded-[18px] bg-white p-1 ring-1 ring-sky-100" role="tablist" aria-label="지원금 나눠 보기">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex min-h-12 flex-wrap items-center justify-center gap-x-1 rounded-[14px] px-1 py-1.5 text-t15 font-bold ${
              tab === t.key ? 'bg-brand text-white' : 'text-sub hover:bg-sky-50'
            }`}
          >
            {t.label}
            {counts[t.key] != null && <span className={tab === t.key ? 'text-white/80' : 'text-mute'}>{counts[t.key]}</span>}
          </button>
        ))}
      </div>

      {tab === 'eligible' && <EligibleTab profile={profile} list={list} items={eligible} likely={likely} rec={rec} />}
      {tab === 'received' && <ReceivedTab state={mine} onFind={() => setTab('eligible')} />}
      {tab === 'all' && <AllTab profile={profile} grants={grants} recIds={recIds} />}
    </Screen>
  )
}

// 내 지원금 요약
function Summary({ state }) {
  if (state.loading && !state.data) return <Skeleton rows={1} />
  if (state.error) return null
  const { fund } = state.data
  return (
    <Link to="/my/fund" className="flex items-center gap-4 rounded-[24px] bg-gradient-to-r from-brand to-sky-400 px-5 py-5 text-white">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-t15 text-white/85">지금 쓸 수 있는 돈</span>
        <span className="text-t32 leading-tight font-bold tracking-tight">{won(fund.balance)}</span>
        <span className="text-t14 text-white/85">지금까지 받은 지원금 {won(fund.totalGranted)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/20 px-3 py-1.5 text-t14 font-bold">
        쓴 내역 <Icon name="chevronRight" size={16} />
      </span>
    </Link>
  )
}

// 탭 ① 받을 수 있는 지원금
function EligibleTab({ profile, list, items, likely, rec }) {
  if (profile.age == null)
    return (
      <Empty
        icon="search"
        title="나이를 넣으면 찾아 드려요"
        desc="나이, 사는 곳, 집안 형편으로 받을 수 있는 지원금을 골라 드려요."
        action={
          <Button to="/welfare" icon="user" className="mt-1">
            내 정보 넣기
          </Button>
        }
      />
    )
  const basis = [`만 ${profile.age}세`, profile.region && shortRegion(profile.region), profile.incomeBracket && `형편 ${incomeLabel(profile.incomeBracket)}`]
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-[16px] bg-sky-50 px-4 py-3">
        <span className="min-w-0 text-t15 text-ink">
          <b>{basis}</b> 기준
        </span>
        <Link to="/welfare" className="shrink-0 text-t15 font-bold text-brand">
          조건 바꾸기
        </Link>
      </div>
      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} loginTitle="로그인하면 지원금 목록을 볼 수 있어요" loginDesc="지금은 로그인해야 지원금 목록을 볼 수 있어요." />
      ) : list.loading && !list.data ? (
        <Skeleton rows={3} />
      ) : items.length === 0 ? (
        <Empty icon="search" title="받을 수 있는 지원금을 아직 못 찾았어요" desc="조건을 바꾸거나 ‘전체’ 탭에서 찾아보세요." />
      ) : (
        <>
          <p className="-mb-1 px-1 text-t15 text-sub">
            받을 가능성 높음 <b className="text-ok">{likely}</b> · 확인 필요 <b className="text-warn">{items.length - likely}</b>
          </p>
          <div className="flex flex-col gap-3">
            {items.map(({ it, j, rec: r, received }) => (
              <BenefitCard key={it.serviceId} it={it} j={j} rec={r} received={!!received} />
            ))}
          </div>
        </>
      )}
      <p className="px-1 text-t13 leading-relaxed text-mute">
        {rec.data?.length ? `‘회원 맞춤’은 가입할 때 넣은 정보로 고른 ${rec.data.length}개예요. ` : ''}내 정보와 맞춰 본 결과예요. 정말 받을 수 있는지는 지원금을 주는 곳에서 정해요.
      </p>
    </>
  )
}

// 탭 ② 받은 지원금
function ReceivedTab({ state, onFind }) {
  const { isLoggedIn } = useAuth()
  // 받은 지원금이 어떤 지원사업인지 찾으려고 전체 목록을 같이 써요 (같은 키라 '전체' 탭과 캐시를 나눠 써요)
  const all = useApi(qk.benefits({}), () => benefitApi.list({}), { enabled: isLoggedIn })
  if (!isLoggedIn) return <NeedLogin title="로그인하면 받은 지원금을 볼 수 있어요" desc="어떤 지원금을 언제 얼마 받았는지 보여 드려요." reason="받은 지원금을 보려면 로그인이 필요해요." />
  if (state.loading && !state.data) return <Skeleton rows={3} />
  if (state.error) return <ErrorBox error={state.error} onRetry={state.reload} />
  const { grants, rest, fund } = state.data
  if (fund.noWallet || (grants.length === 0 && rest === 0))
    return (
      <Empty
        icon="gift"
        title="아직 받은 지원금이 없어요"
        desc="지원금이 들어오면 여기에 바로 보여요."
        action={
          <Button variant="sky" icon="search" className="mt-1" onClick={onFind}>
            받을 수 있는 지원금 보기
          </Button>
        }
      />
    )
  const programs = all.data ?? []
  const programOf = (g) => programs.find((p) => findReceived([g], p))
  return (
    <div className="flex flex-col gap-3">
      {grants.map((g, i) => {
        const p = programOf(g)
        return <GrantCard key={g.grantId ?? g.id ?? i} g={g} link={p ? { to: `/benefits/${encodeURIComponent(p.serviceId)}`, label: '이 지원금의 받는 조건 보기' } : undefined} />
      })}
      {rest > 0 && <GrantCard g={{ amount: rest, programName: grants.length ? '그 밖에 받은 지원금' : '' }} unknown />}
      {state.data.source === 'device' && grants.length > 0 && (
        <p className="flex gap-1.5 px-1 text-t13 leading-relaxed text-mute">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          지원금 이름과 사용 기한은 관리자가 지급할 때 적은 내용이에요. {grants[0].grantedAt ? `가장 최근에 받은 날은 ${date(grants[0].grantedAt)}이에요.` : ''}
        </p>
      )}
    </div>
  )
}

// 탭 ③ 전체 지원사업 (이름으로 찾기)
function AllTab({ profile, grants, recIds }) {
  const [text, setText] = useState('')
  const [keyword, setKeyword] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setKeyword(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])
  const query = keyword ? { keyword } : {}
  const list = useApi(qk.benefits(query), () => benefitApi.list(query))
  const hasAge = profile.age != null
  const items = list.data ?? []
  return (
    <>
      <SearchBox value={text} onChange={setText} placeholder="지원금 이름으로 찾기" />
      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} loginTitle="로그인하면 지원금 목록을 볼 수 있어요" loginDesc="지금은 로그인해야 지원금 목록을 볼 수 있어요." />
      ) : list.loading && !list.data ? (
        <Skeleton rows={4} />
      ) : items.length === 0 ? (
        <Empty icon="gift" title="찾는 지원금이 없어요" desc={keyword ? '다른 말로 찾아보세요.' : '아직 등록된 지원금이 없어요.'} />
      ) : (
        <>
          <p className="-mb-1 px-1 text-t15 text-sub">{items.length}개</p>
          <div className="flex flex-col gap-3">
            {items.map((it) => (
              <BenefitCard key={it.serviceId} it={it} j={hasAge ? judge(profile, it) : null} rec={recIds.has(it.serviceId)} received={!!findReceived(grants, it)} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
