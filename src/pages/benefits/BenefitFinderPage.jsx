import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { benefitApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { REGIONS, shortRegion } from '../../api/labels'
import IncomeInput from '../../components/IncomeInput'
import { bracketFromIncome } from '../../lib/income'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech } from '../../context/settings'
import { MATCH, findReceived, judge } from '../../lib/benefitMatch'
import { APPLY_STATUS, appliedOf, useApplied } from '../../lib/benefitApply'
import { TOPICS, matchBenefit } from '../../lib/benefitSearch'
import { pickProfile, profileQuery, useBenefitProfile } from '../../lib/benefitProfile'
import { useMyGrants } from '../../lib/myGrants'
import Icon from '../../components/ui/Icon'
import { BottomAction, Button, Card, Choice, Empty, ErrorBox, IconBox, Input, Pill, Screen, Skeleton } from '../../components/ui/kit'
import { MatchPill } from './WelfarePages'
import { expectedOf } from '../../lib/benefitAmount'
import ExpectedAmount from '../../components/ExpectedAmount'

// 지원금 찾아보기 (/benefits/find)
// 질문에 하나씩 답하면, 받을 수 있는 지원금 중 아직 안 받은 것을 골라 바로 신청까지 이어 줘요.
//   ① 어떤 도움이 필요하세요? (주제 여러 개 고르기)
//   ② 내 정보가 맞나요? (나이 · 사는 곳 · 집안 형편: 이미 넣은 건 그대로 보여 줘요)
//   ③ 찾은 지원금 → 조건 보기 / 신청하기
const STEPS = ['필요한 도움', '내 정보', '찾은 지원금']

export default function BenefitFinderPage() {
  const [step, setStep] = useState(0)
  const [topics, setTopics] = useState([])
  const profile = useBenefitProfile(useShallow(pickProfile))
  const setField = useBenefitProfile((s) => s.setField)
  // 한 달 소득: 고칠 때마다 소득 구간도 바로 맞춰요 (적다 만 칸은 화면에만 두고 저장하지 않아요)
  const [income, setIncomeText] = useState(() => ({ man: profile.monthlyIncome != null ? String(Math.round(profile.monthlyIncome / 10_000)) : '', size: profile.householdSize ?? null }))
  const changeIncome = (next) => {
    setIncomeText(next)
    const won = next.man === '' ? null : Number(next.man) * 10_000
    const r = bracketFromIncome(won, next.size)
    if (r) useBenefitProfile.getState().setIncome(won, next.size, r.bracket)
  }
  const ageOk = profile.age != null && profile.age > 0

  const speechByStep = [
    sentences('지원금 찾아보기 화면이에요.', '어떤 도움이 필요하세요? 해당하는 것을 모두 골라 주세요. 잘 모르겠으면 바로 다음을 눌러도 돼요.'),
    sentences('내 정보를 확인해 주세요.', ageOk && `지금은 만 ${profile.age}세로 되어 있어요.`, '나이, 사는 곳, 집안 형편을 고르면 맞는 지원금을 찾아 드려요.'),
    null,
  ]
  useScreenSpeech(speechByStep[step])

  if (step === 2) return <Result topics={topics} profile={profile} onBack={() => setStep(1)} onRestart={() => (setTopics([]), setStep(0))} />

  return (
    <Screen back title="지원금 찾아보기">
      <Progress step={step} />

      {step === 0 && (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="text-t24 leading-snug font-bold text-ink-strong">어떤 도움이 필요하세요?</h2>
            <p className="text-t15 text-sub">해당하는 것을 모두 골라 주세요.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TOPICS.map((t) => {
              const on = topics.includes(t.key)
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTopics((a) => (on ? a.filter((k) => k !== t.key) : [...a, t.key]))}
                  className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-[20px] px-2 py-4 text-t17 font-bold transition-colors ${
                    on ? 'bg-brand text-white' : 'bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_20px_rgba(16,24,40,0.06)]'
                  }`}
                >
                  <Icon name={on ? 'check' : t.icon} size={32} />
                  {t.label}
                </button>
              )
            })}
          </div>
          <BottomAction>
            <Button className="w-full" onClick={() => setStep(1)}>
              {topics.length ? `${topics.length}개 골랐어요 · 다음` : '잘 모르겠어요 · 다음'}
            </Button>
          </BottomAction>
        </>
      )}

      {step === 1 && (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="text-t24 leading-snug font-bold text-ink-strong">내 정보가 맞나요?</h2>
            <p className="text-t15 text-sub">받을 수 있는지 맞춰 볼 때만 써요. 이 기기에만 저장돼요.</p>
          </div>

          <Card className="flex flex-col gap-3 p-5">
            <span className="text-t17 font-bold text-ink">나이</span>
            <div className="flex items-center gap-2">
              <span className="text-t17 text-sub">만</span>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                value={profile.age ?? ''}
                onChange={(e) => setField('age', e.target.value === '' ? null : Math.max(0, Math.min(120, Number(e.target.value))))}
                placeholder="예: 72"
                aria-label="나이"
                className="w-28 text-center"
              />
              <span className="text-t17 text-sub">세</span>
            </div>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <span className="text-t17 font-bold text-ink">사는 곳</span>
            <div className="grid grid-cols-3 gap-2">
              {REGIONS.map((r) => (
                <Choice key={r} on={profile.region === r} onClick={() => setField('region', r)} className="h-12 !px-1">
                  {shortRegion(r)}
                </Choice>
              ))}
            </div>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <IncomeInput value={income} onChange={changeIncome} big />
          </Card>

          <Link to="/welfare" className="flex items-center justify-center gap-1 text-t15 font-bold text-brand">
            성별·집 대표·자녀까지 넣어 더 정확하게 찾기 <Icon name="chevronRight" size={18} />
          </Link>

          <BottomAction>
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <Button variant="gray" onClick={() => setStep(0)}>
                이전
              </Button>
              <Button icon="search" disabled={!ageOk} onClick={() => setStep(2)}>
                {ageOk ? '찾기' : '나이를 넣어 주세요'}
              </Button>
            </div>
          </BottomAction>
        </>
      )}
    </Screen>
  )
}

function Progress({ step }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1.5">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-line'}`} />
        ))}
      </div>
      <p className="text-t14 font-bold text-brand">
        {step + 1} / {STEPS.length} · {STEPS[step]}
      </p>
    </div>
  )
}

// ③ 찾은 지원금
function Result({ topics, profile, onBack, onRestart }) {
  const { user } = useAuth()
  const query = profileQuery(profile)
  const list = useApi(qk.benefits(query), () => benefitApi.list(query))
  const mine = useMyGrants()
  const applied = useApplied((s) => s.items)
  const grants = mine.data?.grants ?? []

  // 주제를 여러 개 골랐으면 그중 하나라도 맞으면 보여 줘요
  const byTopic = (it) => !topics.length || topics.some((t) => matchBenefit(it, '', t))
  const found = (list.data ?? [])
    .filter(byTopic)
    .map((it) => ({ it, j: judge(profile, it), received: findReceived(grants, it), app: appliedOf(applied, user?.userId, it.serviceId) }))
    .filter((x) => x.j.result !== 'NOT_ELIGIBLE')
    .sort((a, b) => Number(!!a.received) - Number(!!b.received) || MATCH[a.j.result].order - MATCH[b.j.result].order)
  const fresh = found.filter((x) => !x.received && !x.app)
  const likely = fresh.filter((x) => x.j.result === 'LIKELY').length
  const topicText = topics.map((k) => TOPICS.find((t) => t.key === k)?.label).filter(Boolean).join(', ')

  useScreenSpeech(
    list.data
      ? sentences(
          '찾은 지원금이에요.',
          fresh.length ? `아직 신청하지 않은 지원금이 ${fresh.length}개 있어요. 그중 받을 가능성이 높은 건 ${likely}개예요.` : '새로 신청할 지원금을 찾지 못했어요.',
          fresh[0] && `가장 먼저 볼 지원금은 ${fresh[0].it.serviceName}이에요.`,
          '지원금마다 조건 보기와 신청하기 버튼이 있어요.',
        )
      : null,
  )

  return (
    <Screen back title="찾은 지원금">
      <Card className="flex items-center gap-4 p-5">
        <IconBox name={likely ? 'check' : 'search'} tone={likely ? 'ok' : 'brand'} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-t20 font-bold text-ink-strong">
            {list.loading && !list.data ? '찾는 중이에요' : fresh.length ? `새로 신청할 수 있는 지원금 ${fresh.length}개` : '새로 신청할 지원금이 없어요'}
          </p>
          <p className="text-t14 text-sub">
            만 {profile.age}세{profile.region ? ` · ${shortRegion(profile.region)}` : ''}
            {topicText ? ` · ${topicText}` : ''}
          </p>
        </div>
      </Card>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} loginTitle="로그인하면 지원금을 찾을 수 있어요" loginDesc="지금은 로그인해야 지원금 목록을 볼 수 있어요." />
      ) : list.loading && !list.data ? (
        <Skeleton rows={3} />
      ) : found.length === 0 ? (
        <Empty
          icon="gift"
          title="맞는 지원금을 못 찾았어요"
          desc={topics.length ? '고른 도움을 바꾸거나 빼고 다시 찾아보세요.' : '새 지원금이 생기면 알림으로 알려 드려요.'}
          action={
            <Button variant="sky" icon="refresh" className="mt-1" onClick={onRestart}>
              다시 찾기
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {found.map(({ it, j, received, app }) => (
            <Card key={it.serviceId} className={`flex flex-col gap-3 p-5 ${received ? 'opacity-70' : ''}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                {received ? (
                  <Pill tone="brand" className="gap-1">
                    <Icon name="gift" size={14} /> 이미 받은 지원금
                  </Pill>
                ) : app ? (
                  <Pill tone={APPLY_STATUS[app.status].tone}>{APPLY_STATUS[app.status].label}</Pill>
                ) : (
                  <MatchPill result={j.result} />
                )}
                {it.supportType && <Pill tone="sky">{it.supportType}</Pill>}
              </div>
              <span className="text-t18 leading-snug font-bold text-ink-strong">{it.serviceName}</span>
              {it.summary && <span className="line-clamp-2 text-t15 leading-relaxed text-sub">{it.summary}</span>}
              {!received && <ExpectedAmount e={expectedOf(it, profile)} compact />}
              <div className="grid grid-cols-2 gap-2">
                <Button to={`/benefits/${encodeURIComponent(it.serviceId)}`} variant="sky" size="md" icon="list">
                  조건 보기
                </Button>
                {!received && (
                  <Button to={`/benefits/${encodeURIComponent(it.serviceId)}/apply`} size="md" icon="file">
                    {app ? '신청서 보기' : '신청하기'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <p className="flex gap-2 px-1 text-t14 text-sub">
        <Icon name="info" size={18} className="mt-0.5 shrink-0" />
        내 정보와 맞춰 본 결과예요. 정말 받을 수 있는지는 지원금을 주는 곳에서 정해요.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="gray" icon="chevronLeft" onClick={onBack}>
          내 정보 고치기
        </Button>
        <Button variant="gray" icon="refresh" onClick={onRestart}>
          처음부터
        </Button>
      </div>
    </Screen>
  )
}
