import { useState } from 'react'
import { districtsOf } from '../api/districts'
import { REGIONS, areaLabel, shortRegion } from '../api/labels'
import Icon from './ui/Icon'
import { Sheet } from './ui/kit'

// 지역 고르기: 내 주변 / 시·도 → 시·군·구
//   value: { region, district }, onChange({ region, district })  (둘 다 ''이면 내 주변)
const btn = (on) => `min-h-14 rounded-[14px] px-2 text-t16 font-bold ${on ? 'bg-brand text-white' : 'bg-white text-ink ring-1 ring-sky-100 hover:bg-sky-50'}`


export default function AreaPicker({ value, onChange, nearLabel = '내 주변' }) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState('') // 고르는 중인 시·도
  const pick = (region, district = '') => {
    onChange({ region, district })
    setOpen(false)
    setStep('')
  }
  const districts = districtsOf(step)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-14 w-full items-center gap-3 rounded-[16px] bg-white px-4 text-left shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)]"
        aria-haspopup="dialog"
      >
        <Icon name="pin" size={22} className="text-brand" />
        <span className="flex-1 truncate text-t17 font-bold text-ink">{areaLabel(value) || nearLabel}</span>
        <span className="shrink-0 text-t15 font-bold text-sub">다른 지역 보기</span>
        <Icon name="chevronDown" size={20} className="shrink-0 text-mute" />
      </button>
      {open && (
        <Sheet
          title={step ? `${shortRegion(step)}의 시·군·구` : '어느 지역을 볼까요?'}
          onClose={() => {
            setOpen(false)
            setStep('')
          }}
        >
          {!step ? (
            <div className="grid grid-cols-3 gap-2 pb-2">
              <button type="button" aria-pressed={!value.region} onClick={() => pick('')} className={`col-span-3 ${btn(!value.region)}`}>
                <Icon name="pin" size={18} className="mr-1 inline" /> {nearLabel}
              </button>
              {REGIONS.map((r) => (
                <button key={r} type="button" aria-pressed={value.region === r} onClick={() => setStep(r)} className={btn(value.region === r)}>
                  {shortRegion(r)}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3 pb-2">
              <button type="button" onClick={() => setStep('')} className="flex items-center gap-1 self-start text-t15 font-bold text-brand">
                <Icon name="chevronLeft" size={18} /> 시·도 다시 고르기
              </button>
              <div className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto">
                {districts.length > 1 && (
                  <button type="button" onClick={() => pick(step)} className={`col-span-3 ${btn(value.region === step && !value.district)}`}>
                    {step} 전체
                  </button>
                )}
                {districts.map((d) => (
                  <button key={d} type="button" aria-pressed={value.region === step && value.district === d} onClick={() => pick(step, d)} className={btn(value.region === step && value.district === d)}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
