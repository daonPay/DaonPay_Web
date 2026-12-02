import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/auth'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import Logo from '../../components/ui/Logo'
import { Button, Card, IconBox } from '../../components/ui/kit'

const MENU = [
  { to: '/admin', label: '한눈에 보기', icon: 'home', end: true },
  { to: '/admin/auto', label: '자동 운영', icon: 'refresh' },
  { to: '/admin/ai', label: 'AI 피해 분석', icon: 'fire' },
  { to: '/admin/setup', label: '시연 준비', icon: 'magic' },
  { to: '/admin/places', label: '사용처 관리', icon: 'store' },
  { to: '/admin/import', label: '실제 장소 가져오기', icon: 'pin' },
  { to: '/admin/proposals', label: 'AI 사용처 제안', icon: 'shield' },
  { to: '/admin/funds', label: '지원금 지급', icon: 'gift' },
  { to: '/admin/terminals', label: '가게 단말기', icon: 'qr' },
]

// 관리자 화면 틀: PC 기준 (왼쪽 메뉴 + 넓은 본문). 좁은 화면에서는 메뉴가 위로 올라가요.
export default function AdminLayout() {
  const { isLoggedIn, user, logout, openLogin } = useAuth()
  const { toast, notify } = useSettings()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // 로그인 안 했으면 로그인 화면으로
  useEffect(() => {
    if (!isLoggedIn) openLogin('관리자 계정으로 로그인해 주세요.')
  }, [isLoggedIn, openLogin])

  if (!isLoggedIn) return null

  if (user?.role !== 'ADMIN')
    return (
      <div className="grid min-h-svh place-items-center bg-[#e7f0fb] p-6">
        <Card className="flex max-w-[420px] flex-col items-center gap-4 p-8 text-center">
          <IconBox name="shield" tone="point" size="lg" />
          <h1 className="text-t22 font-bold text-ink-strong">관리자만 들어올 수 있어요</h1>
          <p className="text-t15 text-sub">지금은 {user?.name ?? '일반'} 계정으로 로그인돼 있어요. 관리자 계정으로 다시 로그인해 주세요.</p>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button variant="sky" to="/">
              사용자 화면
            </Button>
            <Button
              onClick={() => {
                logout()
                navigate('/login', { state: { from: '/admin', reason: '관리자 계정으로 로그인해 주세요.' } })
              }}
            >
              다시 로그인
            </Button>
          </div>
        </Card>
      </div>
    )

  return (
    <div className="min-h-svh bg-[#eef4fc] lg:flex">
      {/* 왼쪽 메뉴 */}
      <aside className="border-b border-sky-100 bg-white lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-[248px] lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2 px-5 py-4">
          <Link to="/admin" className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-t12 font-bold text-brand">관리자</span>
          </Link>
        </div>
        <nav aria-label="관리자 메뉴" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0">
          {MENU.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-[14px] px-4 py-3 text-t15 font-bold whitespace-nowrap transition-colors ${
                  isActive ? 'bg-brand text-white shadow-[0_6px_14px_rgba(31,99,224,0.25)]' : 'text-sub hover:bg-sky-50 hover:text-brand'
                }`
              }
            >
              <Icon name={m.icon} size={20} />
              {m.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden flex-col gap-2 border-t border-sky-100 p-4 lg:flex">
          <div className="flex items-center gap-3 rounded-[14px] bg-sky-50 p-3">
            <IconBox name="user" size="sm" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-t14 font-bold text-ink">{user?.name ?? '관리자'}</span>
              <span className="truncate text-t12 text-sub">{user?.email}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/" className="rounded-[12px] px-3 py-2 text-center text-t13 font-bold text-sub ring-1 ring-sky-100 hover:text-brand">
              사용자 화면
            </Link>
            <button
              type="button"
              onClick={() => {
                logout()
                notify('로그아웃했어요.')
                navigate('/')
              }}
              className="rounded-[12px] px-3 py-2 text-t13 font-bold text-sub ring-1 ring-sky-100 hover:text-danger"
            >
              로그아웃
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6">
          <Outlet />
        </div>
      </main>

      {toast && (
        <div
          key={toast.id}
          role="status"
          className="fixed bottom-8 left-1/2 z-[60] -translate-x-1/2 rounded-[16px] bg-brand/95 px-5 py-3.5 text-t15 font-medium text-white shadow-lg"
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}
