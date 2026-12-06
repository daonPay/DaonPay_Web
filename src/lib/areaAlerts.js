import { notificationApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { useAuth } from '../auth/auth'
import { FEATURES } from '../config/features'

// 홈 맨 위에 띄울 알림 (components/AreaAlert): 읽지 않은 것 중 3일 안에 온 재난 위험 · 지원금 들어옴
const DAY = 24 * 60 * 60 * 1000

export function useAreaAlerts() {
  const { isLoggedIn } = useAuth()
  const q = useApi(qk.notifications({ unread: true, home: true, recent: 3 }), async () => {
    // 3일 안에 온 것만 (받아 올 때 걸러요)
    const r = await notificationApi.mine({ isRead: false, page: 0, size: 10 })
    const now = Date.now()
    return (r?.content ?? []).filter((n) => !n.createdAt || now - new Date(n.createdAt).getTime() < 3 * DAY)
  }, {
    enabled: isLoggedIn && FEATURES.notifications,
    refetchInterval: 30_000,
  })
  const list = q.data ?? []
  return {
    disaster: list.find((n) => n.type === 'DISASTER_ALERT'),
    grant: list.find((n) => n.type === 'GRANT_RECEIVED'),
  }
}

// 읽어 주기용 문장
export function areaAlertSentence({ disaster, grant }) {
  return [
    disaster && `중요한 알림이 있어요. ${disaster.title}. ${disaster.content ?? ''} 가까운 대피소 보기 버튼을 누르면 사는 곳의 대피소를 보여 드려요.`,
    grant && `${grant.title}. ${grant.content ?? ''}`,
  ]
    .filter(Boolean)
    .join(' ')
}

