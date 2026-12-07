import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSettings } from '../../context/settings'
import { describeDom } from '../../stores/uiStore'
import Icon from '../ui/Icon'
import Logo from '../ui/Logo'
import NotificationBell from './NotificationBell'
import { FEATURES } from '../../config/features'

// 아래 탭 5개: 사용자가 하려는 일 순서(확인 → 받기 → 쓰기)
// 5칸 대칭: 홈 · 가게 · [QR 결제] · 대피소 · 내 정보
const TABS = [
  { to: '/', label: '홈', icon: 'home', end: true },
  { to: '/places', label: '가게', icon: 'store', match: ['/places'] },
  { to: '/qr', label: 'QR 결제', icon: 'qr', main: true, match: ['/qr', '/pay'] },
  { to: '/shelters', label: '대피소', icon: 'shield', match: ['/shelters'] },
  { to: '/my', label: '내 정보', icon: 'user', match: ['/my', '/benefits', '/welfare', ...(FEATURES.benefits ? ['/find', '/applications'] : [])] },
]

const isActive = (t, pathname) =>
  t.end ? pathname === t.to : (t.match ?? [t.to]).some((m) => pathname === m || pathname.startsWith(`${m}/`))

// 모바일 우선 화면 틀: PC에서도 가운데 480px 폭으로 보여요.
export default function AppLayout() {
  const { pathname } = useLocation()
  const { toast, voiceGuide, speak, speaking, readScreen, spokenAt, senior } = useSettings()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // 화면 읽어 주기: 각 화면이 내용 설명을 읽어요. 설명이 없는 화면은 제목과 소제목이라도 읽어요.
  useEffect(() => {
    if (!voiceGuide) return undefined
    const changedAt = Date.now()
    const t = setTimeout(() => {
      if (spokenAt.current >= changedAt) return
      const text = describeDom()
      if (text) speak(text, { screen: true })
    }, 3000) // 화면이 자기 설명을 읽을 시간을 넉넉히 줘요 (먼저 제목을 읽다가 끊기고 다른 말을 하지 않게)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, voiceGuide])

  return (
    <div className="min-h-svh bg-[#e7f0fb]">
      <div className="relative mx-auto flex min-h-svh w-full max-w-[480px] flex-col bg-page sm:shadow-[0_0_40px_rgba(16,24,40,0.08)]">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-page/90 px-4 py-2 backdrop-blur">
          <Link to="/" aria-label="다온페이 홈" className="-ml-2">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            {/* 어느 화면에서든 한 번 눌러 지금 화면을 소리로 듣기 (읽는 중엔 멈추기) */}
            <button
              type="button"
              data-no-speak
              onClick={readScreen}
              aria-label={speaking ? '읽기 멈추기' : '이 화면 소리로 듣기'}
              className={`flex items-center gap-1.5 rounded-full font-bold ring-1 transition-colors ${senior ? 'h-12 px-4 text-t16' : 'h-11 px-3.5 text-t14'} ${
                speaking ? 'bg-point text-white ring-point' : 'bg-white text-brand ring-sky-100 hover:bg-sky-50'
              }`}
            >
              <Icon name={speaking ? 'x' : 'volume'} size={senior ? 22 : 20} />
              {speaking ? '멈추기' : '듣기'}
            </button>
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 px-4 pt-2 pb-32">
          <Outlet />
        </main>

        <nav
          aria-label="주 메뉴"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-sky-100 bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur"
        >
          <ul className="grid grid-cols-5 items-end">
            {TABS.map((t) => {
              const on = isActive(t, pathname)
              return (
                <li key={t.to}>
                  <NavLink
                    to={t.to}
                    end={t.end}
                    aria-current={on ? 'page' : undefined}
                    className={`flex flex-col items-center gap-0.5 rounded-[14px] py-1.5 ${senior ? 'text-t15' : 'text-t13'} ${on ? 'font-bold text-brand' : 'font-medium text-sub'}`}
                  >
                    {t.main ? (
                      <span className={`-mt-5 mb-0.5 grid ${senior ? 'size-16' : 'size-14'} place-items-center rounded-full text-white shadow-[0_8px_18px_rgba(31,99,224,0.35)] ring-4 ring-white ${on ? 'bg-brand' : 'bg-gradient-to-br from-sky-400 to-brand'}`}>
                        <Icon name={t.icon} size={senior ? 30 : 26} strokeWidth={2.2} />
                      </span>
                    ) : (
                      <span className={`grid ${senior ? 'h-10 w-14' : 'h-8 w-12'} place-items-center rounded-full ${on ? 'bg-sky-50' : ''}`}>
                        <Icon name={t.icon} size={senior ? 28 : 24} strokeWidth={on ? 2.2 : 1.9} />
                      </span>
                    )}
                    {t.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        {toast && (
          <div
            key={toast.id}
            role="status"
            className="fixed bottom-28 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 rounded-[16px] bg-brand/95 px-5 py-3.5 text-center text-t15 font-medium text-white shadow-lg"
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  )
}
