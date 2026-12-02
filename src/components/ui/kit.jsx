import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/auth'
import Icon from './Icon'

// ─────────────────────────────────────────────
// 다온페이 디자인 시스템 (모바일 우선)
// - 한 화면 폭 최대 480px, 손가락으로 누르기 쉬운 56px 버튼
// - 글자보다 아이콘 + 짧은 말, 상태는 색 + 글자 함께
// ─────────────────────────────────────────────

export const SHADOW = 'shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)]'

// 화면 틀: 위쪽 제목줄(뒤로가기) + 본문
export function Screen({ title, back = false, right, children, className = '' }) {
  const navigate = useNavigate()
  return (
    <div className={`flex flex-col gap-5 ${className}`}>
      {(title || back) && (
        <div className="flex min-h-12 items-center gap-1">
          {back && (
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
              aria-label="뒤로 가기"
              className="-ml-2 grid size-11 place-items-center rounded-full text-ink hover:bg-white"
            >
              <Icon name="chevronLeft" size={26} />
            </button>
          )}
          {title && <h1 className="min-w-0 flex-1 truncate text-t24 font-bold tracking-tight text-ink-strong">{title}</h1>}
          {right}
        </div>
      )}
      {children}
    </div>
  )
}

export function Card({ as: Tag = 'div', className = '', children, ...rest }) {
  // 배경색을 따로 주면 흰 바탕을 빼요 (같은 속성 클래스가 겹치지 않게)
  const bg = /(^|\s)bg-(?!gradient)/.test(className) ? '' : 'bg-white'
  return (
    <Tag className={`rounded-[24px] ${bg} ${SHADOW} ${className}`} {...rest}>
      {children}
    </Tag>
  )
}

export function Section({ title, action, children, className = '' }) {
  return (
    <section className={`flex flex-col gap-3 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-1">
          {title && <h2 className="text-t18 font-bold text-ink-strong">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function MoreLink({ to, children = '전체 보기' }) {
  return (
    <Link to={to} className="flex items-center gap-0.5 text-t15 font-bold text-sub hover:text-brand">
      {children}
      <Icon name="chevronRight" size={18} />
    </Link>
  )
}

const TONE_BG = {
  brand: 'bg-brand-soft text-brand',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  point: 'bg-point-soft text-point',
  sky: 'bg-sky-50 text-sky-500',
  gray: 'bg-surface text-sub',
}

// 둥근 아이콘 칸
export function IconBox({ name, tone = 'brand', size = 'md' }) {
  const box = size === 'lg' ? 'size-14 rounded-[18px]' : size === 'sm' ? 'size-9 rounded-[12px]' : 'size-11 rounded-[14px]'
  const ic = size === 'lg' ? 28 : size === 'sm' ? 18 : 22
  return (
    <span className={`grid shrink-0 place-items-center ${box} ${TONE_BG[tone] ?? TONE_BG.brand}`}>
      <Icon name={name} size={ic} />
    </span>
  )
}

const DOT = { ok: 'bg-ok', warn: 'bg-[#e0a100]', danger: 'bg-danger', brand: 'bg-brand', point: 'bg-point', gray: 'bg-mute' }
const TXT = { ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', brand: 'text-brand', point: 'text-point', gray: 'text-sub' }

// 상태: 색 점 + 굵은 글자
export function Status({ tone = 'gray', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-t14 font-bold whitespace-nowrap ${TXT[tone] ?? TXT.gray} ${className}`}>
      <span className={`size-2 rounded-full ${DOT[tone] ?? DOT.gray}`} />
      {children}
    </span>
  )
}

// 알약 표시
export function Pill({ tone = 'gray', children, className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-t13 font-bold whitespace-nowrap ${TONE_BG[tone] ?? TONE_BG.gray} ${className}`}>
      {children}
    </span>
  )
}

// 목록 한 줄: [아이콘] 제목/설명 … 오른쪽 >
export function Row({ to, onClick, icon, tone, title, desc, right, chevron = true, className = '' }) {
  const body = (
    <>
      {icon && <IconBox name={icon} tone={tone} />}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-t17 font-bold text-ink">{title}</span>
        {desc && <span className="truncate text-t14 text-sub">{desc}</span>}
      </span>
      {right && <span className="flex shrink-0 flex-col items-end gap-1 text-right">{right}</span>}
      {chevron && (to || onClick) && <Icon name="chevronRight" size={20} className="text-mute" />}
    </>
  )
  const cls = `flex w-full min-h-[72px] items-center gap-3 px-4 py-3 text-left transition-colors ${to || onClick ? 'active:bg-tile hover:bg-tile' : ''} ${className}`
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>
  return <div className={cls}>{body}</div>
}

export function List({ children, className = '' }) {
  return <Card className={`divide-y divide-line/70 overflow-hidden ${className}`}>{children}</Card>
}

// 버튼: primary(가장 중요한 한 가지) / soft / ghost / danger
const BTN = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-brand/40',
  soft: 'bg-brand-soft text-brand hover:bg-[#dce8fd] disabled:opacity-50',
  gray: 'bg-surface text-ink hover:bg-line/60 disabled:opacity-50',
  danger: 'bg-danger-soft text-danger hover:bg-[#fbdcd7] disabled:opacity-50',
  white: 'bg-white text-ink hover:bg-sky-50',
  sky: 'bg-sky-50 text-brand hover:bg-sky-100',
}
export function Button({ to, variant = 'primary', size = 'lg', icon, loading, className = '', children, ...rest }) {
  const h = size === 'lg' ? 'h-14 text-t17 rounded-[16px] px-5' : 'h-11 text-t15 rounded-[12px] px-4'
  const cls = `inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed ${h} ${BTN[variant]} ${className}`
  const inner = (
    <>
      {loading ? <Spinner /> : icon && <Icon name={icon} size={size === 'lg' ? 22 : 18} />}
      {children}
    </>
  )
  if (to) return <Link to={to} className={cls}>{inner}</Link>
  return (
    <button type="button" className={cls} disabled={loading || rest.disabled} {...rest}>
      {inner}
    </button>
  )
}

export function Spinner({ className = '' }) {
  return <span className={`inline-block size-5 animate-spin rounded-full border-[2.5px] border-current border-t-transparent ${className}`} aria-hidden="true" />
}

// 화면 아래에 붙는 큰 버튼 자리 (하단 탭 위)
export function BottomAction({ children }) {
  return (
    <div className="sticky bottom-[84px] z-20 -mx-4 mt-2 bg-gradient-to-t from-page via-page/95 to-page/0 px-4 pt-4 pb-2">{children}</div>
  )
}

// 입력칸
export function Field({ label, hint, error, children }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-t15 font-bold text-ink">{label}</span>
      {children}
      {error ? <span className="text-t14 font-medium text-danger">{error}</span> : hint && <span className="text-t14 text-sub">{hint}</span>}
    </label>
  )
}

// 누르기 전에도 칸이 잘 보이게: 흰 바탕 + 또렷한 테두리, 예시 글자도 너무 흐리지 않게 (고령층 피드백)
export const inputCls =
  'h-14 w-full rounded-[16px] border-2 border-[#c3cedf] bg-white px-4 text-t17 text-ink placeholder:text-[#7d8696] hover:border-sky-400 focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none'

export function Input({ className = '', ...props }) {
  return <input className={`${inputCls} ${className}`} {...props} />
}

// 크게 고르는 칩 (지역·종류)
export function Choice({ on, onClick, icon, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex items-center justify-center gap-2 rounded-[16px] px-3 py-3 text-t16 font-bold transition-colors ${
        on ? 'bg-brand text-white' : `bg-white text-ink ${SHADOW} hover:bg-tile`
      } ${className}`}
    >
      {icon && <Icon name={icon} size={22} />}
      {children}
    </button>
  )
}

// 가로로 넘기는 필터
// - 스크롤바는 숨기고, 마우스로 끌거나 휠을 굴려도 옆으로 넘어가요.
// - 고른 칩은 자동으로 화면 안으로 들어와요.
export function Chips({ items, value, onChange }) {
  const ref = useRef(null)
  const drag = useRef({ down: false, x: 0, left: 0, moved: false })

  useEffect(() => {
    const box = ref.current
    const el = box?.querySelector('[aria-selected="true"]')
    if (!box || !el) return
    // 페이지는 움직이지 않고 칩 줄만 옆으로 맞춰요
    const target = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2
    box.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [value])

  useEffect(() => {
    const box = ref.current
    if (!box) return undefined
    // 세로 휠을 가로 스크롤로 바꿔 줘요 (PC)
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && box.scrollWidth > box.clientWidth) {
        e.preventDefault()
        box.scrollLeft += e.deltaY
      }
    }
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => box.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse') return // 터치는 브라우저 기본 스크롤
    drag.current = { down: true, x: e.clientX, left: ref.current.scrollLeft, moved: false }
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d.down) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 4) d.moved = true
    ref.current.scrollLeft = d.left - dx
  }
  const end = () => {
    drag.current.down = false
  }

  return (
    <div className="relative -mx-4">
      <div
        ref={ref}
        role="tablist"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerLeave={end}
        className="no-scrollbar flex cursor-grab touch-pan-x gap-2 overflow-x-auto scroll-px-4 px-4 py-1.5 select-none active:cursor-grabbing"
      >
        {items.map(([k, label, icon]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={value === k}
            onClick={(e) => {
              if (drag.current.moved) {
                e.preventDefault() // 끌다가 놓은 건 누른 걸로 치지 않아요
                drag.current.moved = false
                return
              }
              onChange(k)
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-t15 font-bold whitespace-nowrap transition-colors ${
              value === k ? 'bg-brand text-white shadow-[0_4px_12px_rgba(31,99,224,0.25)]' : 'bg-white text-sub ring-1 ring-sky-100 hover:text-brand'
            }`}
          >
            {icon && <Icon name={icon} size={18} />}
            {label}
          </button>
        ))}
      </div>
      {/* 오른쪽에 더 있다는 걸 흐림으로 알려 줘요 */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-page to-page/0" />
    </div>
  )
}

// 지역 고르기: 버튼을 누르면 아래에서 지역 목록(3칸)이 올라와요.
export function RegionPicker({ regions, value, onChange, allLabel = '모든 지역', short = (r) => r }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex h-14 w-full items-center gap-3 rounded-[16px] bg-white px-4 text-left ${SHADOW}`}
        aria-haspopup="dialog"
      >
        <Icon name="pin" size={22} className="text-brand" />
        <span className="flex-1 text-t17 font-bold text-ink">{value ? value : allLabel}</span>
        <span className="text-t15 font-bold text-sub">지역 바꾸기</span>
        <Icon name="chevronDown" size={20} className="text-mute" />
      </button>
      {open && (
        <Sheet title="지역 고르기" onClose={() => setOpen(false)}>
          <div className="grid grid-cols-3 gap-2 pb-2">
            {['', ...regions].map((r) => {
              const on = value === r
              return (
                <button
                  key={r || 'all'}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    onChange(r)
                    setOpen(false)
                  }}
                  className={`h-14 rounded-[14px] text-t16 font-bold ${r === '' ? 'col-span-3' : ''} ${
                    on ? 'bg-brand text-white' : 'bg-white text-ink ring-1 ring-sky-100 hover:bg-sky-50'
                  }`}
                >
                  {r ? short(r) : allLabel}
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </>
  )
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <Icon name="search" size={22} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-mute" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${inputCls} bg-white pl-12 ${SHADOW}`}
      />
    </div>
  )
}

// 아래에서 올라오는 창
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92svh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-page px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-[28px]"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-t22 font-bold text-ink-strong">{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="grid size-11 place-items-center rounded-full hover:bg-white">
            <Icon name="x" size={24} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ── 불러오기 상태 ─────────────────────────────
export function Skeleton({ rows = 3, className = '' }) {
  return (
    <Card className={`flex flex-col gap-4 p-5 ${className}`} aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="size-11 animate-pulse rounded-[14px] bg-surface" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-4 w-2/3 animate-pulse rounded bg-surface" />
            <span className="h-3 w-1/3 animate-pulse rounded bg-surface" />
          </span>
        </div>
      ))}
    </Card>
  )
}

export function Empty({ icon = 'info', title, desc, action }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <IconBox name={icon} tone="gray" size="lg" />
      <p className="text-t17 font-bold text-ink">{title}</p>
      {desc && <p className="text-t15 text-sub">{desc}</p>}
      {action}
    </Card>
  )
}

// 로그인이 필요한 칸 (둘러보기 중일 때)
export function NeedLogin({ title = '로그인하면 볼 수 있어요', desc, reason }) {
  const { openLogin } = useAuth()
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <IconBox name="user" tone="brand" size="lg" />
      <p className="text-t17 font-bold text-ink">{title}</p>
      {desc && <p className="text-t15 text-sub">{desc}</p>}
      <Button className="mt-1 w-full" onClick={() => openLogin(reason)}>
        로그인하기
      </Button>
    </Card>
  )
}

export function ErrorBox({ error, onRetry, loginTitle, loginDesc }) {
  if (error?.needsLogin) return <NeedLogin title={loginTitle} desc={loginDesc} />
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <IconBox name="alert" tone="danger" size="lg" />
      <p className="text-t17 font-bold text-ink">불러오지 못했어요</p>
      <p className="text-t15 text-sub">{error?.message ?? '잠시 후 다시 시도해 주세요.'}</p>
      {onRetry && (
        <Button variant="gray" size="md" icon="refresh" onClick={onRetry}>
          다시 시도
        </Button>
      )}
    </Card>
  )
}

// 불러오는 중 / 오류 / 빈 목록 / 내용 을 한 번에
export function Async({ state, rows = 3, empty, isEmpty, loginTitle, loginDesc, children }) {
  const { data, error, loading, reload } = state
  if (loading && !data) return <Skeleton rows={rows} />
  if (error) return <ErrorBox error={error} onRetry={reload} loginTitle={loginTitle} loginDesc={loginDesc} />
  if (data == null) return null
  if (empty && (isEmpty ? isEmpty(data) : Array.isArray(data?.content) ? data.content.length === 0 : false)) return empty
  return children(data)
}

export function MoreButton({ list }) {
  if (!list.hasMore) return null
  return (
    <Button variant="white" className={`w-full ${SHADOW}`} loading={list.loading} onClick={list.loadMore}>
      더 보기
    </Button>
  )
}

// 정보 표 (왼쪽 이름 / 오른쪽 값)
export function InfoRows({ rows }) {
  return (
    <dl className="flex flex-col">
      {rows
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v], i) => (
          <div key={k} className={`flex items-start justify-between gap-4 py-3.5 ${i > 0 ? 'border-t border-line/60' : ''}`}>
            <dt className="shrink-0 text-t15 text-sub">{k}</dt>
            <dd className="text-right text-t16 font-bold break-all text-ink">{v}</dd>
          </div>
        ))}
    </dl>
  )
}
