import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { benefitApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech, useSettings } from '../../context/settings'
import { conditionRows, judge } from '../../lib/benefitMatch'
import { APPLY_METHODS, APPLY_REASONS, APPLY_STATUS, appliedOf, documentsOf, phoneOf, useApplied } from '../../lib/benefitApply'
import { pickProfile, useBenefitProfile } from '../../lib/benefitProfile'
import Icon from '../../components/ui/Icon'
import { BottomAction, Button, Card, Choice, Empty, Field, Input, NeedLogin, Pill, Screen, Skeleton } from '../../components/ui/kit'
import { ConditionTable } from './WelfarePages'
import { expectedOf } from '../../lib/benefitAmount'
import ExpectedAmount from '../../components/ExpectedAmount'

// 지원금 신청하기 (/benefits/:id/apply)
// 지원금은 주는 곳(정부·지자체)에서 받아요. 앱은 신청 길을 한 단계씩 안내하고, 창구에 보여 줄 '신청서'를 만들어 줘요.
//   ① 받는 조건 확인  ② 준비할 것 (챙겼는지 체크)  ③ 신청서 쓰기 (이름·연락처·사는 곳·이유)  ④ 신청 방법 고르기  ⑤ 신청서 완성
// 신청서는 이 기기에만 저장돼요 (서버에 신청 API가 생기면 그때 보내요). 신청 내역은 /benefits/applied 에서 봐요.
const STEPS = ['받는 조건', '준비할 것', '신청서 쓰기', '신청 방법', '완성']

export default function BenefitApplyPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { isLoggedIn, user } = useAuth()
  const d = useApi(qk.benefit(id), () => benefitApi.get(id))
  const it = d.data
  const items = useApplied((s) => s.items)
  const saved = it ? appliedOf(items, user?.userId, it.serviceId) : null

  if (!isLoggedIn)
    return (
      <Screen back title="지원금 신청하기">
        <NeedLogin title="로그인하면 신청을 도와 드려요" desc="신청서를 만들고 신청 내역을 모아 볼 수 있어요." reason="지원금을 신청하려면 로그인이 필요해요." />
      </Screen>
    )
  if (d.loading && !it)
    return (
      <Screen back title="지원금 신청하기">
        <Skeleton rows={4} />
      </Screen>
    )
  if (d.error || !it)
    return (
      <Screen back title="지원금 신청하기">
        <Empty icon="alert" title="지원금 정보를 불러오지 못했어요" desc={d.error?.message} />
      </Screen>
    )
  // 이미 만든 신청서가 있고 '보기'로 들어왔으면 바로 완성 화면, '수정하기'로 들어왔으면 신청서 쓰기 단계부터
  return <Wizard key={it.serviceId} it={it} saved={saved} startAt={saved && params.get('view') ? 4 : saved && params.get('edit') ? 2 : 0} />
}

function Wizard({ it, saved, startAt }) {
  const { user } = useAuth()
  const { notify } = useSettings()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const save = useApplied((s) => s.save)
  const [step, setStep] = useState(startAt)
  const rows = conditionRows(profile, it.conditions)
  const j = judge(profile, it)
  const docs = documentsOf(it)
  const phone = phoneOf(it)
  const applyUrl = it.onlineUrl || it.detailUrl
  const place = it.receptionAgency || '사는 곳의 행정복지센터(주민센터)'

  const [checked, setChecked] = useState(() => new Set(saved?.docs ?? []))
  const [form, setForm] = useState(() => ({
    name: saved?.form?.name ?? user?.name ?? '',
    phone: saved?.form?.phone ?? '',
    address: saved?.form?.address ?? [profile.region, profile.district].filter(Boolean).join(' '),
    reasons: saved?.form?.reasons ?? [],
    memo: saved?.form?.memo ?? '',
  }))
  const [method, setMethod] = useState(saved?.method ?? (it.local ? 'APP' : applyUrl ? 'ONLINE' : phone ? 'PHONE' : 'VISIT'))
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const formOk = form.name.trim() && form.address.trim()
  const count = (k) => rows.filter((r) => r.status === k).length

  const ways = [
    it.local && { key: 'APP', title: '다온페이로 바로', desc: '다온페이에서 신청서를 바로 내요. 피해가 확인되면 지원금이 다온페이로 들어와요.' },
    applyUrl && { key: 'ONLINE', title: '온라인으로', desc: '공식 안내 화면에서 신청해요.' },
    phone && { key: 'PHONE', title: `전화로 (${phone})`, desc: '전화로 묻고 신청 방법을 안내받아요.' },
    { key: 'VISIT', title: '직접 가서', desc: `${place}에 가서 신청해요.` },
  ].filter(Boolean)

  const store = (status) => save(user?.userId, it, { method, status, docs: [...checked], form })

  useScreenSpeech(
    [
      sentences(`${it.serviceName} 신청하기예요.`, `첫 번째, 받는 조건이에요. ${count('ok')}가지가 맞고, ${count('missing')}가지는 확인이 필요해요.`),
      sentences('두 번째, 준비할 것이에요.', `${docs.join(', ')}.`, '챙긴 것을 눌러 표시해 주세요.'),
      sentences('세 번째, 신청서를 써요.', '이름과 사는 곳을 확인하고, 신청하는 이유를 골라 주세요.'),
      sentences('네 번째, 어떻게 신청할지 골라 주세요.', ways.map((w) => w.title).join(', ') + '이 있어요.'),
      sentences(
        '신청서가 완성됐어요.',
        method === 'VISIT' && `${place}에 가서 이 화면을 보여 주세요.`,
        saved?.status === 'APPLIED' ? '이미 신청했다고 기록되어 있어요.' : '신청을 마쳤으면 신청했어요 버튼을 눌러 주세요.',
      ),
    ][step],
  )

  return (
    <Screen back title="지원금 신청하기">
      <div className="flex flex-col gap-2">
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-line'}`} />
          ))}
        </div>
        <p className="text-t14 font-bold text-brand">
          {step + 1} / {STEPS.length} · {STEPS[step]}
        </p>
        <p className="text-t17 leading-snug font-bold text-ink-strong">{it.serviceName}</p>
      </div>

      {step === 0 && (
        <>
          <h2 className="text-t24 leading-snug font-bold text-ink-strong">받는 조건을 확인해요</h2>
          <ExpectedAmount e={expectedOf(it, profile)} />
          <ConditionTable rows={rows} />
          {j.result === 'NOT_ELIGIBLE' && (
            <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
              맞지 않는 조건이 있어요. 신청하기 전에 주는 곳에 꼭 물어보세요.
            </p>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="text-t24 leading-snug font-bold text-ink-strong">이것을 챙겨 주세요</h2>
            <p className="text-t15 text-sub">챙긴 것을 누르면 표시돼요.</p>
          </div>
          <div className="flex flex-col gap-2">
            {docs.map((doc) => {
              const on = checked.has(doc)
              return (
                <button
                  key={doc}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() =>
                    setChecked((s) => {
                      const n = new Set(s)
                      if (on) n.delete(doc)
                      else n.add(doc)
                      return n
                    })
                  }
                  className={`flex items-center gap-3 rounded-[18px] px-4 py-4 text-left text-t17 font-bold ring-1 ${on ? 'bg-ok-soft text-ok ring-ok/30' : 'bg-white text-ink ring-sky-100'}`}
                >
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${on ? 'bg-ok text-white' : 'bg-sky-50 text-sky-300'}`}>
                    <Icon name="check" size={20} />
                  </span>
                  {doc}
                </button>
              )
            })}
          </div>
          <p className="text-t14 text-sub">
            {checked.size}/{docs.length} 챙겼어요. 다 챙기지 않아도 다음으로 갈 수 있어요.
          </p>
        </>
      )}

      {step === 2 && (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="text-t24 leading-snug font-bold text-ink-strong">신청서를 써요</h2>
            <p className="text-t15 text-sub">이미 아는 내용은 채워 두었어요. 맞는지만 봐 주세요.</p>
          </div>
          <Field label="이름">
            <Input value={form.name} onChange={set('name')} autoComplete="name" />
          </Field>
          <Field label="연락처 (선택)" hint="결과를 알려 줄 때 써요.">
            <Input value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="예: 010-1234-5678" />
          </Field>
          <Field label="사는 곳">
            <Input value={form.address} onChange={set('address')} placeholder="예: 경상북도 의성군" />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="text-t16 font-bold text-ink">신청하는 이유 (여러 개 골라도 돼요)</span>
            <div className="flex flex-wrap gap-2">
              {APPLY_REASONS.map((r) => {
                const on = form.reasons.includes(r)
                return (
                  <Choice
                    key={r}
                    on={on}
                    icon={on ? 'check' : undefined}
                    onClick={() => setForm((f) => ({ ...f, reasons: on ? f.reasons.filter((x) => x !== r) : [...f.reasons, r] }))}
                  >
                    {r}
                  </Choice>
                )
              })}
            </div>
          </div>
          <textarea
            value={form.memo}
            onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value.slice(0, 200) }))}
            rows={3}
            placeholder="더 알려 주실 내용 (선택)"
            aria-label="더 알려 주실 내용"
            className="w-full resize-none rounded-[16px] border-2 border-transparent bg-white p-4 text-t17 text-ink shadow-sm placeholder:text-placeholder focus:border-brand/50 focus:outline-none"
          />
        </>
      )}

      {step === 3 && (
        <>
          <h2 className="text-t24 leading-snug font-bold text-ink-strong">어떻게 신청할까요?</h2>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="신청 방법">
            {ways.map((w) => (
              <button
                key={w.key}
                type="button"
                role="radio"
                aria-checked={method === w.key}
                onClick={() => setMethod(w.key)}
                className={`flex items-center gap-3 rounded-[18px] px-4 py-4 text-left ${method === w.key ? 'bg-sky-50 ring-2 ring-brand' : 'bg-white ring-1 ring-sky-100'}`}
              >
                <Icon name={APPLY_METHODS[w.key].icon} size={26} className="shrink-0 text-brand" />
                <span className="flex flex-col">
                  <span className="text-t17 font-bold text-ink-strong">{w.title}</span>
                  <span className="text-t14 text-sub">{w.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 4 && (
        <Done
          it={it}
          form={form}
          method={method}
          place={place}
          applyUrl={applyUrl}
          phone={phone}
          saved={saved}
          onEdit={() => setStep(2)}
          onApplied={() => (store('APPLIED'), notify('신청 내역에 넣어 두었어요. 지원금이 들어오면 알림으로 알려 드려요.'))}
        />
      )}

      {step < 4 && (
        <BottomAction>
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            {step > 0 ? (
              <Button variant="gray" onClick={() => setStep((s) => s - 1)}>
                이전
              </Button>
            ) : (
              <Button variant="gray" to={`/benefits/${encodeURIComponent(it.serviceId)}`}>
                조건 자세히
              </Button>
            )}
            <Button
              disabled={step === 2 && !formOk}
              onClick={() => {
                if (step === 3) {
                  store(saved?.status === 'APPLIED' ? 'APPLIED' : 'READY')
                  notify('신청서를 만들었어요.')
                }
                setStep((s) => s + 1)
              }}
            >
              {step === 3 ? '신청서 만들기' : '다음'}
            </Button>
          </div>
        </BottomAction>
      )}
    </Screen>
  )
}

// ⑤ 신청서 완성: 창구에 보여 주거나, 온라인·전화로 신청할 때 보면서 말해요
function Done({ it, form, method, place, applyUrl, phone, saved, onEdit, onApplied }) {
  const { speak } = useSettings()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const e = expectedOf(it, profile)
  const applied = saved?.status === 'APPLIED'
  const rows = [
    ['신청할 지원금', it.serviceName],
    ...(e ? [['예상 지원금', `${e.main} (예상)`]] : []),
    ['이름', form.name],
    ['연락처', form.phone || '적지 않음'],
    ['사는 곳', form.address],
    ['신청하는 이유', [...form.reasons, form.memo].filter(Boolean).join(', ') || '적지 않음'],
    ['신청 방법', APPLY_METHODS[method].label],
    ['만든 날', date(saved?.appliedAt ?? new Date().toISOString())],
  ]
  return (
    <>
      <Card className="flex flex-col gap-4 p-5 ring-2 ring-brand/30">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-t22 font-bold text-ink-strong">신청서</h2>
          <Pill tone={APPLY_STATUS[applied ? 'APPLIED' : 'READY'].tone}>{APPLY_STATUS[applied ? 'APPLIED' : 'READY'].label}</Pill>
        </div>
        <dl className="flex flex-col divide-y divide-sky-50">
          {rows.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5 py-2.5">
              <dt className="text-t14 font-bold text-sub">{k}</dt>
              <dd className="text-t17 leading-snug font-bold whitespace-pre-line text-ink-strong">{v}</dd>
            </div>
          ))}
        </dl>
        <Button variant="sky" size="md" icon="volume" data-no-speak className="self-start" onClick={() => speak(sentences(...rows.map(([k, v]) => `${k}, ${v}.`)))}>
          신청서 읽어 주기
        </Button>
      </Card>

      {method === 'VISIT' && (
        <p className="flex gap-2 rounded-[16px] bg-sky-50 px-4 py-3 text-t16 leading-relaxed text-ink">
          <Icon name="pin" size={22} className="mt-0.5 shrink-0 text-brand" />
          <span>
            <b>{place}</b>에 가서 <b>“{it.serviceName} 신청하러 왔어요”</b>라고 말씀하시고 이 화면을 보여 주세요.
          </span>
        </p>
      )}
      {method === 'APP' && !applied && (
        <p className="flex gap-2 rounded-[16px] bg-sky-50 px-4 py-3 text-t16 leading-relaxed text-ink">
          <Icon name="file" size={22} className="mt-0.5 shrink-0 text-brand" />
          <span>
            아래 <b>신청서 내기</b>를 누르면 내 신청 내역에 기록돼요. 피해가 확인되면 지원금이 다온페이로 들어오고, 알림으로 알려 드려요.
          </span>
        </p>
      )}
      {method === 'ONLINE' && applyUrl && (
        <a href={applyUrl} target="_blank" rel="noreferrer" className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-white text-t17 font-bold text-brand ring-1 ring-sky-100">
          <Icon name="external" size={22} /> 공식 안내 열어서 신청하기
        </a>
      )}
      {method === 'PHONE' && phone && (
        <a href={`tel:${phone}`} className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-white text-t17 font-bold text-brand ring-1 ring-sky-100">
          <Icon name="phone" size={22} /> {phone} 전화 걸기
        </a>
      )}

      {applied ? (
        <p className="flex gap-2 rounded-[16px] bg-ok-soft px-4 py-3 text-t16 font-bold text-ok">
          <Icon name="check" size={22} className="shrink-0" />
          {date(saved.appliedAt)}에 신청했어요. 결과는 주는 곳에서 알려 줘요.
        </p>
      ) : (
        <Button icon="check" onClick={onApplied}>
          {method === 'APP' ? '신청서 내기' : '신청을 마쳤어요'}
        </Button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="gray" icon="file" onClick={onEdit}>
          신청서 고치기
        </Button>
        <Button variant="sky" icon="list" to="/benefits/applied">
          내 신청 내역
        </Button>
      </div>
      <Link to="/benefits/find" className="flex items-center justify-center gap-1 text-t15 font-bold text-brand">
        <Icon name="search" size={18} /> 다른 지원금도 찾아보기
      </Link>
      <p className="px-1 text-t13 leading-relaxed text-mute">신청서는 이 휴대폰에만 저장돼요. 받을지 말지는 지원금을 주는 곳에서 정하고, 지원금이 들어오면 알림으로 알려 드려요.</p>
    </>
  )
}
