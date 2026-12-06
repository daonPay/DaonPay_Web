import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { userApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { districtsOf } from '../../api/districts'
import { REGIONS } from '../../api/labels'
import IncomeInput from '../../components/IncomeInput'
import { bracketFromIncome, manText } from '../../lib/income'
import { useAuth } from '../../auth/auth'
import { useScreenSpeech, useSettings } from '../../context/settings'
import { fillProfileFromServer, pickProfile, useBenefitProfile } from '../../lib/benefitProfile'
import Icon from '../../components/ui/Icon'
import { Button, Card, Field, Input, NeedLogin, Screen, Skeleton, inputCls } from '../../components/ui/kit'

// 내 가입 정보 (/my/profile): 나이 · 사는 곳(시·도, 시·군·구) · 한 달 소득(→ 소득 구간)
// 이 정보로
//   - 받을 수 있는 지원금을 골라 드리고
//   - 사는 시·군·구에 위성이 재난을 찾으면 알림과 지원금이 와요 (서버가 시·군·구로 대상을 정해요)
//   - 위치를 못 찾을 때 가게·대피소를 사는 곳 기준으로 보여 줘요
export default function ProfilePage() {
  const { isLoggedIn } = useAuth()
  // 서버에 저장된 내 정보(GET /users/me)를 먼저 받아 이 기기 조건에 채워요. 서버가 안 되면 이 기기 값으로 보여 줘요.
  const me = useApi(
    qk.me,
    async () => {
      const r = await userApi.me()
      fillProfileFromServer(r)
      return r
    },
    { enabled: isLoggedIn, retry: false },
  )
  const assess = useApi(qk.incomeAssessment, () => userApi.incomeAssessment(), { enabled: isLoggedIn && !!me.data, retry: false })

  useScreenSpeech(
    '내 정보 바꾸기 화면이에요. 나이, 사는 곳, 시·군·구, 가족 수와 한 달 소득을 고칠 수 있어요. 사는 시·군·구에 재난이 나면 이 정보로 알림과 지원금을 보내 드려요. 다 고치면 저장하기 버튼을 눌러 주세요.',
  )

  if (!isLoggedIn)
    return (
      <Screen back title="내 정보">
        <NeedLogin title="로그인하면 내 정보를 볼 수 있어요" reason="내 정보를 보려면 로그인이 필요해요." />
      </Screen>
    )
  if (me.loading)
    return (
      <Screen back title="내 정보">
        <Skeleton rows={4} />
      </Screen>
    )
  return <ProfileForm key={me.data ? 'server' : 'device'} fromServer={!!me.data} assess={assess.data} />
}

function ProfileForm({ fromServer, assess }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { notify } = useSettings()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const setField = useBenefitProfile((s) => s.setField)
  const [form, setForm] = useState({
    age: profile.age ?? '',
    region: profile.region ?? '',
    district: profile.district ?? '',
  })
  const [income, setIncome] = useState({ man: profile.monthlyIncome != null ? String(Math.round(profile.monthlyIncome / 10_000)) : '', size: profile.householdSize ?? null })
  const incomeWon = income.man === '' ? null : Number(income.man) * 10_000
  // 예전에 소득 구간만 넣은 회원은 소득 칸을 비워 두면 그 구간을 그대로 써요
  const bracket = bracketFromIncome(incomeWon, income.size) ?? (income.man === '' && profile.incomeBracket ? { bracket: profile.incomeBracket } : null)
  const [busy, setBusy] = useState(false)
  const districts = districtsOf(form.region)
  const ageNum = Number(form.age)
  const ageOk = form.age !== '' && Number.isInteger(ageNum) && ageNum >= 0 && ageNum <= 130
  const ready = ageOk && form.region && form.district && bracket

  const save = async () => {
    if (!ready || busy) return
    setBusy(true)
    const body = { age: ageNum, region: form.region, district: form.district, incomeBracket: bracket.bracket, monthlyIncome: incomeWon, householdSize: income.size }
    setField('age', ageNum)
    setField('region', form.region)
    setField('district', form.district)
    if (incomeWon != null) useBenefitProfile.getState().setIncome(incomeWon, income.size, bracket.bracket)
    try {
      const saved = await userApi.updateMe(body)
      fillProfileFromServer(saved) // 서버가 정한 소득 구간으로 맞춰요
      queryClient.invalidateQueries({ queryKey: ['users', 'me'] })
      notify('내 정보를 저장했어요. 재난 알림과 지원금도 바뀐 사는 곳으로 보내 드려요.')
    } catch (e) {
      notify(
        e.status === 404 || e.status === 405
          ? '이 휴대폰에 저장했어요. 서버에 바꾸는 기능이 생기면 재난 알림·지원금 대상도 함께 바뀌어요.'
          : `이 휴대폰에는 저장했지만 서버에 저장하지 못했어요. ${e.message}`,
      )
    } finally {
      setBusy(false)
      navigate('/my')
    }
  }

  return (
    <Screen back title="내 정보">
      <Card className="flex items-start gap-3 bg-sky-50 p-4">
        <Icon name="info" size={20} className="mt-0.5 shrink-0 text-brand" />
        <p className="text-t15 leading-relaxed text-ink">
          사는 <b>시·군·구</b>에 위성이 재난을 찾으면, 신청하지 않아도 알림과 지원금이 바로 와요. 받을 수 있는 지원금을 고를 때와, 위치를 못 찾을 때 가게·대피소를 보여 줄 때도 써요.
        </p>
      </Card>

      {assess?.profileComplete && <IncomeGuide a={assess} />}
      {!fromServer && <p className="px-1 text-t13 text-mute">서버에서 내 정보를 불러오지 못해 이 휴대폰에 저장된 값으로 보여 드려요.</p>}

      <Card className="flex flex-col gap-5 p-5">
        <div className="w-32">
          <Field label="나이 (만)" error={form.age !== '' && !ageOk ? '0~130 사이' : ''}>
            <Input type="number" inputMode="numeric" min={0} max={130} value={form.age} onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))} placeholder="예: 72" />
          </Field>
        </div>
        <Field label="사는 곳 (시·도)">
          <select
            value={form.region}
            onChange={(e) => {
              const region = e.target.value
              const list = districtsOf(region)
              setForm((f) => ({ ...f, region, district: list.length === 1 ? list[0] : '' }))
            }}
            className={`${inputCls} select-arrow`}
          >
            <option value="">골라 주세요</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </Field>
        <Field label="시·군·구">
          <select value={form.district} disabled={!form.region} onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))} className={`${inputCls} select-arrow disabled:opacity-50`}>
            <option value="">{form.region ? '골라 주세요' : '시·도를 먼저 골라 주세요'}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
        <IncomeInput value={income} onChange={setIncome} />
      </Card>

      <Button className="w-full" icon="check" disabled={!ready} loading={busy} onClick={save}>
        저장하기
      </Button>
    </Screen>
  )
}

// 서버의 월 소득 기준 안내 (GET /users/me/income-assessment): 실제 수급 여부가 아니라 1차 안내예요
function IncomeGuide({ a }) {
  const rows = [
    ['기초생활보장', a.basicLivelihoodIncomePotential],
    ['긴급복지지원', a.emergencyWelfareIncomePotential],
    ['한시 재난·민생 지원금', a.temporaryDisasterSupportIncomePotential],
  ]
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-t14 font-bold text-sub">지금 저장된 소득 기준</span>
        <span className="text-t20 font-bold text-ink-strong">
          {a.bracketLabel}
          {a.monthlyIncome != null && <span className="ml-2 text-t15 font-medium text-sub">한 달 {manText(a.monthlyIncome)} · {a.householdSize}명</span>}
        </span>
        {a.medianIncomeGuide && <span className="text-t14 text-sub">{a.medianIncomeGuide}</span>}
      </div>
      <ul className="flex flex-col gap-1.5">
        {rows.map(([label, ok]) => (
          <li key={label} className="flex items-center justify-between gap-2 rounded-[12px] bg-surface px-3 py-2 text-t15">
            <span className="text-ink">{label}</span>
            <span className={`font-bold ${ok ? 'text-ok' : 'text-mute'}`}>{ok ? '소득 기준 맞을 수 있어요' : '소득 기준 넘어요'}</span>
          </li>
        ))}
      </ul>
      {(a.guidance ?? []).map((g) => (
        <p key={g} className="flex gap-1.5 text-t14 leading-relaxed text-sub">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          {g}
        </p>
      ))}
    </Card>
  )
}
