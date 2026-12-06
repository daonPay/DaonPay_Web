import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { notificationApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date, shortRegion } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { FEATURES } from '../../config/features'
import Icon from '../ui/Icon'
import { Spinner } from '../ui/kit'

// 헤더 알림 버튼: 누르면 버튼 바로 아래에 알림 창이 열려요.
// 바깥을 누르거나, Esc를 누르거나, 다른 화면으로 가면 닫혀요.
export default function NotificationBell() {
  const { pathname } = useLocation()
  const { isLoggedIn } = useAuth()
  const [open, setOpen] = useState(false)
  const [openedAt, setOpenedAt] = useState(pathname)
  const box = useRef(null)
  const on = FEATURES.notifications && isLoggedIn

  // 화면이 바뀌면 닫기
  const isOpen = open && openedAt === pathname

  // 안 읽은 개수: 화면을 바꿀 때마다, 그리고 30초마다 다시 봐요 (위성 위험 분석은 서버가 몇 분마다 돌려요)
  const unread = useApi(qk.notifications({ unread: true, at: pathname }), () => notificationApi.mine({ isRead: false, page: 0, size: 1 }), {
    enabled: on,
    refetchInterval: 30_000,
  })
  const list = useApi(qk.notifications({ recent: true }), () => notificationApi.mine({ page: 0, size: 6 }), { enabled: on && isOpen, staleTime: 0 })
  const [readIds, setReadIds] = useState(() => new Set())
  const unreadCount = Math.max(0, (unread.data?.totalElements ?? 0) - readIds.size)

  useEffect(() => {
    if (!isOpen) return undefined
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  const read = (n) => {
    if (n.isRead || readIds.has(n.notificationId)) return
    setReadIds((s) => new Set(s).add(n.notificationId))
    notificationApi
      .read(n.notificationId)
      .then(() => {
        unread.reload()
        setReadIds((s) => {
          const next = new Set(s)
          next.delete(n.notificationId)
          return next
        })
        list.reload()
      })
      .catch(() => {})
  }

  const readAll = async () => {
    try {
      await notificationApi.readAll()
      list.reload()
      unread.reload()
      setReadIds(new Set())
    } catch {
      /* 다음에 다시 시도 */
    }
  }

  const items = list.data?.content ?? []
  const hasUnread = items.some((n) => !n.isRead && !readIds.has(n.notificationId))

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !(o && openedAt === pathname))
          setOpenedAt(pathname)
        }}
        aria-label={`알림${unreadCount ? ` ${unreadCount}개` : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`relative grid size-11 place-items-center rounded-full ring-1 ring-sky-100 transition-colors ${
          isOpen ? 'bg-brand text-white' : 'bg-white text-brand hover:bg-sky-50'
        }`}
      >
        <Icon name="bell" size={24} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-point px-1 text-t11 font-bold text-white ring-2 ring-page">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="알림"
          className="absolute top-[calc(100%+10px)] right-0 z-50 w-[340px] max-w-[calc(100vw_-_2rem)] overflow-hidden rounded-[22px] bg-white shadow-[0_12px_40px_rgba(31,99,224,0.18)] ring-1 ring-sky-100"
        >
          {/* 말풍선 꼬리 */}
          <span aria-hidden="true" className="absolute -top-1.5 right-4 size-3 rotate-45 bg-white ring-1 ring-sky-100 [clip-path:polygon(0_0,100%_0,0_100%)]" />

          <div className="flex items-center justify-between border-b border-sky-100 px-4 py-3">
            <span className="text-t17 font-bold text-ink-strong">알림</span>
            {on && hasUnread && (
              <button type="button" onClick={readAll} className="rounded-full px-2 py-1 text-t14 font-bold text-brand hover:bg-sky-50">
                모두 읽음
              </button>
            )}
          </div>

          <div className="max-h-[min(420px,60svh)] overflow-y-auto">
            {!on ? (
              <Message
                title="아직 알림이 없어요"
                desc={isLoggedIn || !FEATURES.notifications ? '사는 곳에 재난 위험이 생기면 여기에서 알려 드려요.' : '로그인하면 알림을 받을 수 있어요.'}
              />
            ) : list.loading && !list.data ? (
              <div className="grid place-items-center py-10 text-brand">
                <Spinner />
              </div>
            ) : list.error ? (
              <Message title="불러오지 못했어요" desc={list.error.message} />
            ) : items.length === 0 ? (
              <Message title="새 알림이 없어요" desc="사는 곳에 재난 위험이 생기면 여기에서 알려 드려요." />
            ) : (
              <ul className="divide-y divide-sky-100">
                {items.map((n) => {
                  const unreadOne = !n.isRead && !readIds.has(n.notificationId)
                  const risk = RISK[n.riskLevel]
                  const where = [n.region && shortRegion(n.region), n.district].filter(Boolean).join(' ')
                  return (
                    <li key={n.notificationId} className={unreadOne ? 'bg-sky-50/60' : ''}>
                      <button type="button" onClick={() => read(n)} className="flex w-full gap-3 px-4 pt-3.5 pb-2 text-left hover:bg-sky-50">
                        <span className={`mt-2 size-2 shrink-0 rounded-full ${unreadOne ? 'bg-brand' : 'bg-transparent'}`} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-1.5">
                            {risk && <span className={`rounded-full px-2 py-0.5 text-t12 font-bold ${risk.cls}`}>{risk.label}</span>}
                            <span className={`text-t15 ${unreadOne ? 'font-bold text-ink-strong' : 'font-medium text-ink'}`}>{n.title}</span>
                          </span>
                          {n.content && <span className="text-t14 text-sub">{n.content}</span>}
                          <span className="text-t12 text-mute">
                            {where && `${where} · `}
                            {date(n.createdAt, { time: true })}
                          </span>
                        </span>
                      </button>
                      {risk?.shelter && (
                        <Link
                          to="/shelters"
                          onClick={() => (read(n), setOpen(false))}
                          className="ml-9 mb-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-t14 font-bold text-brand ring-1 ring-sky-100 hover:bg-sky-50"
                        >
                          <Icon name="shield" size={16} /> 가까운 대피소 보기
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// 서버 위험도 → 알림 표시
const RISK = {
  HIGH: { label: '긴급', cls: 'bg-danger text-white', shelter: true },
  MEDIUM: { label: '주의', cls: 'bg-warn-soft text-warn', shelter: true },
  LOW: { label: '안내', cls: 'bg-sky-50 text-brand' },
}

function Message({ title, desc }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-sky-50 text-sky-400">
        <Icon name="bell" size={24} />
      </span>
      <p className="text-t16 font-bold text-ink">{title}</p>
      {desc && <p className="text-t14 text-sub">{desc}</p>}
    </div>
  )
}
