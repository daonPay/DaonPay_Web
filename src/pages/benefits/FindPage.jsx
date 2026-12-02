import { useState } from 'react'
import { Link } from 'react-router-dom'
import { matchApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { DAMAGE_CHOICES, MATCH_STATUS, REGIONS, disasterType, shortRegion } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import Icon from '../../components/ui/Icon'
import { BottomAction, Button, Card, Choice, Empty, IconBox, List, Screen, Status } from '../../components/ui/kit'

const EXTRA = ['집이 물에 잠겼어요', '집이 부서졌어요', '농작물 피해', '가게·사업장 피해', '다친 사람이 있어요', '차량 피해']

// 내 지원금 찾기: 한 화면에 질문 하나씩 (사는 곳 → 피해 → 더 알려 주기 → 결과)
export default function FindPage() {
  const { requireAuth, isLoggedIn } = useAuth()
  const [step, setStep] = useState(0)
  const [region, setRegion] = useState('')
  const [damage, setDamage] = useState('')
  const [extra, setExtra] = useState([])
  const [memo, setMemo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const last = useApi(qk.matches, () => matchApi.mine(), { enabled: isLoggedIn && step === 0 && !result })

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const additionalInfo = [...extra, memo.trim()].filter(Boolean).join(', ')
      const res = await matchApi.request({ region, damageType: damage, additionalInfo: additionalInfo || undefined })
      setResult(res.matchedPrograms ?? [])
      setStep(3)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const STEPS = ['사는 곳', '피해 종류', '더 알려 주기']

  if (step === 3 && result) return <Result items={result} onRestart={() => { setResult(null); setStep(0) }} region={region} damage={damage} />

  return (
    <Screen back title="내 지원금 찾기">
      {/* 진행 표시 */}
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

      {step === 0 && (
        <>
          <h2 className="text-t24 leading-snug font-bold text-ink-strong">어디에 사세요?</h2>
          <div className="grid grid-cols-3 gap-2">
            {REGIONS.map((r) => (
              <Choice key={r} on={region === r} onClick={() => setRegion(r)} className="h-14">
                {shortRegion(r)}
              </Choice>
            ))}
          </div>
          {isLoggedIn && last.data?.matches?.length > 0 && (
            <button type="button" onClick={() => { setResult(last.data.matches); setStep(3) }} className="flex items-center justify-center gap-1 text-t15 font-bold text-sub hover:text-brand">
              <Icon name="clock" size={18} /> 지난번 찾은 결과 보기
            </button>
          )}
          <BottomAction>
            <Button className="w-full" disabled={!region} onClick={() => setStep(1)}>
              다음
            </Button>
          </BottomAction>
        </>
      )}

      {step === 1 && (
        <>
          <h2 className="text-t24 leading-snug font-bold text-ink-strong">어떤 피해를 입으셨어요?</h2>
          <div className="grid grid-cols-2 gap-2">
            {DAMAGE_CHOICES.map((d) => {
              const t = disasterType(d)
              const on = damage === d
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDamage(d)}
                  className={`flex flex-col items-center gap-2 rounded-[20px] py-5 text-t17 font-bold transition-colors ${
                    on ? 'bg-brand text-white' : 'bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_20px_rgba(16,24,40,0.06)]'
                  }`}
                >
                  <Icon name={t.icon} size={34} />
                  {t.label}
                </button>
              )
            })}
          </div>
          <BottomAction>
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <Button variant="gray" onClick={() => setStep(0)}>
                이전
              </Button>
              <Button disabled={!damage} onClick={() => setStep(2)}>
                다음
              </Button>
            </div>
          </BottomAction>
        </>
      )}

      {step === 2 && (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="text-t24 leading-snug font-bold text-ink-strong">해당하는 게 있으면 골라 주세요</h2>
            <p className="text-t15 text-sub">없으면 바로 찾기를 눌러도 돼요.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXTRA.map((x) => {
              const on = extra.includes(x)
              return (
                <Choice key={x} on={on} onClick={() => setExtra((a) => (on ? a.filter((v) => v !== x) : [...a, x]))} icon={on ? 'check' : undefined}>
                  {x}
                </Choice>
              )
            })}
          </div>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value.slice(0, 200))}
            rows={3}
            placeholder="더 알려 주실 내용 (선택)"
            aria-label="더 알려 주실 내용"
            className="w-full resize-none rounded-[16px] border-2 border-transparent bg-white p-4 text-t17 text-ink shadow-sm placeholder:text-placeholder focus:border-brand/50 focus:outline-none"
          />
          <Card className="flex flex-col gap-1 p-4 text-t15">
            <span className="text-sub">고른 내용</span>
            <span className="font-bold text-ink">
              {region} · {disasterType(damage).label}
            </span>
          </Card>
          {error && (
            <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
              {error.message}
            </p>
          )}
          <BottomAction>
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <Button variant="gray" onClick={() => setStep(1)} disabled={busy}>
                이전
              </Button>
              <Button icon="search" loading={busy} onClick={() => requireAuth(run, '내 정보에 맞는 지원금을 찾으려면 로그인이 필요해요.')}>
                찾기
              </Button>
            </div>
          </BottomAction>
        </>
      )}
    </Screen>
  )
}

function Result({ items, onRestart, region, damage }) {
  const order = { POTENTIAL_MATCH: 0, NEEDS_REVIEW: 1, NOT_MATCHED: 2 }
  const sorted = [...items].sort((a, b) => (order[a.matchStatus] ?? 3) - (order[b.matchStatus] ?? 3))
  const ok = sorted.filter((m) => m.matchStatus === 'POTENTIAL_MATCH').length
  const review = sorted.filter((m) => m.matchStatus === 'NEEDS_REVIEW').length

  return (
    <Screen back title="찾은 지원금">
      <Card className="flex items-center gap-4 p-5">
        <IconBox name={ok ? 'check' : 'search'} tone={ok ? 'ok' : 'gray'} size="lg" />
        <div className="flex flex-col">
          <p className="text-t20 font-bold text-ink-strong">{ok ? `${ok}개를 받을 수 있어요` : review ? `${review}개는 확인이 필요해요` : '맞는 지원금을 못 찾았어요'}</p>
          {region && damage && (
            <p className="text-t14 text-sub">
              {region} · {disasterType(damage).label}
            </p>
          )}
        </div>
      </Card>

      {sorted.length === 0 ? (
        <Empty icon="gift" title="지금은 맞는 지원금이 없어요" desc="새 지원사업이 열리면 알림으로 알려 드릴게요." />
      ) : (
        <List>
          {sorted.map((m) => {
            const s = MATCH_STATUS[m.matchStatus] ?? MATCH_STATUS.NEEDS_REVIEW
            return (
              <Link key={`${m.matchId}-${m.programId}`} to={`/benefits/${m.programId}`} className="flex items-start gap-3 px-4 py-4 hover:bg-tile">
                <IconBox name={s.icon} tone={s.tone} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <Status tone={s.tone}>{s.label}</Status>
                  <span className="text-t17 leading-snug font-bold text-ink">{m.programName}</span>
                  {m.matchReason && <span className="text-t14 text-sub">{m.matchReason}</span>}
                </span>
                <Icon name="chevronRight" size={20} className="mt-3 text-mute" />
              </Link>
            )
          })}
        </List>
      )}

      <p className="flex gap-2 px-1 text-t14 text-sub">
        <Icon name="info" size={18} className="mt-0.5" />
        추천 결과예요. 실제 지급은 담당 기관의 심사로 정해져요.
      </p>
      <Button variant="gray" icon="refresh" onClick={onRestart} className="w-full">
        다시 찾기
      </Button>
    </Screen>
  )
}
