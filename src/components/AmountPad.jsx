import { won } from '../api/labels'
import Icon from './ui/Icon'
import { Button } from './ui/kit'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del']
const QUICK = [1000, 5000, 10000, 50000]

// 금액 입력판 (가게 단말기 · 사용자 QR 결제에서 같이 써요)
export default function AmountPad({ label = '받을 금액', value, onChange, max = 10_000_000, note }) {
  const press = (k) => {
    if (k === 'del') return onChange(Math.floor(value / 10))
    const next = Number(`${value || ''}${k}`)
    if (next <= max) onChange(next)
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-1 py-2">
        <span className="text-t16 text-sub">{label}</span>
        <span className={`text-t44 leading-tight font-bold tracking-tight ${value ? 'text-ink-strong' : 'text-sky-200'}`} aria-live="polite">
          {won(value)}
        </span>
        {note}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {QUICK.map((q) => (
          <Button key={q} variant="sky" size="md" onClick={() => onChange(Math.min(max, value + q))}>
            +{q >= 10000 ? `${q / 10000}만` : `${q / 1000}천`}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === 'del' ? '지우기' : k}
            className="grid h-16 place-items-center rounded-[16px] bg-sky-50 text-t24 font-bold text-ink active:bg-sky-100"
          >
            {k === 'del' ? <Icon name="chevronLeft" size={28} /> : k}
          </button>
        ))}
      </div>
    </div>
  )
}
