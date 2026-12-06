import { incomeLabel } from '../api/labels'
import { bracketFromIncome, manText, medianOf } from '../lib/income'
import { Choice, Input } from './ui/kit'

// 한 달 소득 입력: 가구원 수 + 집 전체의 한 달 소득(만 원)
//   value: { man: '150' (만 원, 글자), size: 1~7 }, onChange(next)
// 입력하면 2026년 기준 중위소득 대비 몇 %인지와 형편 구간을 바로 보여 줘요.
const SIZES = [1, 2, 3, 4, 5, 6, 7]

export default function IncomeInput({ value, onChange, big = false }) {
  const won = value.man === '' ? null : Number(value.man) * 10_000
  const r = bracketFromIncome(won, value.size)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <span className={`${big ? 'text-t17' : 'text-t15'} font-bold text-ink`}>함께 사는 가족 수 (나 포함)</span>
        <div className="grid grid-cols-4 gap-2">
          {SIZES.map((n) => (
            <Choice key={n} on={value.size === n} onClick={() => onChange({ ...value, size: n })} className="!px-1 !py-2.5 !text-t15">
              {n === 7 ? '7명+' : `${n}명`}
            </Choice>
          ))}
        </div>
      </div>
      <label className="flex flex-col gap-2">
        <span className={`${big ? 'text-t17' : 'text-t15'} font-bold text-ink`}>집 전체의 한 달 소득</span>
        <span className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={value.man}
            onChange={(e) => onChange({ ...value, man: e.target.value.replace(/[^\d]/g, '').slice(0, 5) })}
            placeholder="예: 150"
            aria-label="한 달 소득 (만 원)"
          />
          <span className="shrink-0 text-t17 font-bold text-ink">만 원</span>
        </span>
        <span className="text-t13 text-mute">월급·연금·용돈 등 집에 한 달 동안 들어오는 돈을 모두 더해 대략 적어 주세요. 없으면 0이에요.</span>
      </label>
      {r && (
        <p className="rounded-[14px] bg-sky-50 px-4 py-3 text-t15 leading-relaxed text-ink">
          {value.size}명 가구 기준 중위소득({manText(medianOf(value.size))})의 <b>약 {r.percent}%</b>예요. 형편은 <b className="text-brand">‘{incomeLabel(r.bracket)}’</b>로 맞춰 볼게요.
        </p>
      )}
    </div>
  )
}
