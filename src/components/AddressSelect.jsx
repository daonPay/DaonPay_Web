import { districtsOf } from '../api/districts'
import { REGIONS } from '../api/labels'
import { inputCls } from './ui/kit'

// 사는 곳: 시·도와 시·군·구를 한 칸에서 나란히 골라요 (글씨를 키우면 두 줄로 내려가요)
//   value: { region, district }, onChange({ region, district })
export default function AddressSelect({ value, onChange, big = false }) {
  const districts = districtsOf(value.region)
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={`mb-2 ${big ? 'text-t17' : 'text-t15'} font-bold text-ink`}>사는 곳</legend>
      <div className="flex flex-wrap gap-2">
        <select
          value={value.region}
          onChange={(e) => {
            const region = e.target.value
            const list = districtsOf(region)
            onChange({ region, district: list.length === 1 ? list[0] : '' }) // 세종처럼 하나뿐이면 바로 골라 둬요
          }}
          className={`${inputCls} select-arrow min-w-[9rem] flex-1`}
          aria-label="사는 곳 (시·도)"
        >
          <option value="">도·광역시 (예: 경상북도)</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <select
          value={value.district}
          onChange={(e) => onChange({ ...value, district: e.target.value })}
          disabled={!value.region}
          className={`${inputCls} select-arrow min-w-[9rem] flex-1 disabled:opacity-50`}
          aria-label="사는 곳 (시·군·구)"
        >
          <option value="">시·군·구 (예: 의성군)</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
