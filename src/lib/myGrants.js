import { fundApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { useAuth } from '../auth/auth'
import { readGrantInfo } from './grantInfo'

// 내가 받은 지원금 (건별)
//   fund   : 서버 GET /support-funds/me → { totalGranted, balance }
//   grants : 서버 GET /support-funds/me/grants (요청 중) → 없으면 관리자가 이 브라우저에서 지급하며 적은 내용
//   rest   : 받은 총액 중 어떤 지원금인지 적히지 않은 금액 (0이면 없음)
// 지원금 화면 · 지원금 상세(이미 받은 지원금인지)에서 같이 써요. 결제·지급 뒤 invalidate(['fund'])로 함께 새로 고쳐져요.
async function load(userId) {
  const fund = await fundApi.me()
  const uid = fund.userId ?? userId
  const { list, source } = await fundApi.grants().then(
    (g) => ({ list: Array.isArray(g) ? g : (g?.content ?? []), source: 'server' }),
    () => ({ list: readGrantInfo(uid), source: 'device' }),
  )
  const sum = list.reduce((n, g) => n + (Number(g.amount) || 0), 0)
  return { fund, grants: list, source, rest: Math.max(0, (fund.totalGranted ?? 0) - sum) }
}

export function useMyGrants() {
  const { isLoggedIn, user } = useAuth()
  return useApi(qk.fundGrants, () => load(user?.userId), { enabled: isLoggedIn })
}
