import Icon from './ui/Icon'

// 예상 지원금 한 줄 (e: expectedOf() 결과)
//   compact: 목록 카드용 (한 줄), 기본: 크게 + 설명 + 기준
export default function ExpectedAmount({ e, compact = false, big = false }) {
  if (!e) return null
  const icon = e.kind === 'service' ? 'user' : e.kind === 'rate' ? 'cross' : 'wallet'
  if (compact)
    return (
      <span className={`flex flex-wrap items-baseline gap-x-1.5 ${big ? 'text-t17' : 'text-t15'}`}>
        <span className="font-bold text-sub">예상 지원금</span>
        <b className={e.kind === 'unknown' ? 'text-sub' : 'text-brand'}>{e.main}</b>
      </span>
    )
  return (
    <div className="flex items-start gap-3 rounded-[18px] bg-white px-4 py-3.5 ring-1 ring-sky-100">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-sky-50 text-brand">
        <Icon name={icon} size={22} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-t14 font-bold text-sub">예상 지원금</span>
        <span className={`${big ? 'text-t24' : 'text-t20'} leading-snug font-bold text-ink-strong`}>{e.main}</span>
        {e.sub && <span className="text-t14 leading-relaxed text-sub">{e.sub}</span>}
        <span className="text-t12 text-mute">기준: {e.basis} · 실제 금액은 주는 곳의 심사로 정해져요</span>
      </span>
    </div>
  )
}
