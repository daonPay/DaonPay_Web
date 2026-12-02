import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { applicationApi, programApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { ELIGIBILITY_TYPES, date, manwon, periodState, won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Async, BottomAction, Button, Card, IconBox, InfoRows, Screen, Section, Sheet, Status } from '../../components/ui/kit'

const ELIG_ICON = { REGION: 'pin', DAMAGE_TYPE: 'alert', DAMAGE: 'alert', INCOME: 'wallet', AGE: 'user', HOUSEHOLD: 'home', HOUSING: 'home' }

export default function BenefitDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { requireAuth } = useAuth()
  const { notify } = useSettings()
  const program = useApi(qk.program(id), () => programApi.get(id))
  // 상세에 자격 조건이 없으면 자격 조건 API로 한 번 더
  const needElig = program.data && !program.data.eligibility
  const elig = useApi(qk.eligibility(id, needElig), () => programApi.eligibility(id), { enabled: !!needElig })

  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const apply = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await applicationApi.create({ programId: Number(id), documents: [] })
      setConfirm(false)
      notify('신청을 마쳤어요.')
      navigate(`/applications/${res.applicationId}`, { replace: true })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen back title="지원금 안내">
      <Async state={program} rows={4}>
        {(p) => {
          const st = periodState(p.applicationStart, p.applicationEnd)
          const conditions = p.eligibility ?? elig.data?.eligibility ?? []
          return (
            <>
              <Card className="flex flex-col gap-4 p-5">
                <div className="flex items-center gap-2">
                  <Status tone={st.tone}>{st.label}</Status>
                  {p.organization && <span className="text-t14 text-sub">· {p.organization}</span>}
                </div>
                <h2 className="text-t24 leading-snug font-bold text-ink-strong">{p.programName}</h2>
                <div className="flex items-end justify-between rounded-[18px] bg-brand-soft px-4 py-4">
                  <span className="text-t15 font-bold text-brand">받을 수 있는 금액</span>
                  <span className="text-t28 leading-none font-bold text-brand">{manwon(p.supportAmount)}</span>
                </div>
                <InfoRows
                  rows={[
                    ['신청 기간', p.applicationStart || p.applicationEnd ? `${date(p.applicationStart)} ~ ${date(p.applicationEnd)}` : ''],
                    ['지원 금액', p.supportAmount ? won(p.supportAmount) : ''],
                  ]}
                />
              </Card>

              {p.description && (
                <Section title="어떤 지원인가요?">
                  <Card className="p-5 text-t16 leading-relaxed whitespace-pre-line text-ink">{p.description}</Card>
                </Section>
              )}

              <Section title="누가 받을 수 있나요?">
                {conditions.length === 0 ? (
                  <Card className="p-5 text-t15 text-sub">{elig.loading ? '불러오는 중…' : '자격 조건 정보가 아직 없어요. 공식 안내를 확인해 주세요.'}</Card>
                ) : (
                  <Card className="flex flex-col divide-y divide-line/60 px-4">
                    {conditions.map((c) => (
                      <div key={c.eligibilityId ?? `${c.conditionType}-${c.conditionValue}`} className="flex items-center gap-3 py-3.5">
                        <IconBox name={ELIG_ICON[c.conditionType] ?? 'check'} tone="ok" size="sm" />
                        <div className="flex min-w-0 flex-col">
                          <span className="text-t13 font-bold text-sub">{ELIGIBILITY_TYPES[c.conditionType] ?? c.conditionType}</span>
                          <span className="text-t16 font-bold text-ink">{c.description || c.conditionValue}</span>
                        </div>
                      </div>
                    ))}
                  </Card>
                )}
              </Section>

              {p.sourceUrl && (
                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-1.5 text-t15 font-bold text-sub underline-offset-4 hover:text-brand hover:underline"
                >
                  공식 안내 보기 <Icon name="arrowRight" size={18} />
                </a>
              )}

              <BottomAction>
                <Button
                  className="w-full"
                  icon="file"
                  disabled={!st.open}
                  onClick={() => requireAuth(() => setConfirm(true), '지원금을 신청하려면 로그인이 필요해요.')}
                >
                  {st.open ? '신청하기' : st.label === '신청 전' ? '아직 신청 기간이 아니에요' : '신청이 마감됐어요'}
                </Button>
              </BottomAction>

              {confirm && (
                <Sheet title="이대로 신청할까요?" onClose={() => !busy && setConfirm(false)}>
                  <Card className="mb-4 flex flex-col gap-1 p-5">
                    <span className="text-t14 text-sub">{p.organization}</span>
                    <span className="text-t18 font-bold text-ink-strong">{p.programName}</span>
                    <span className="text-t22 font-bold text-brand">{manwon(p.supportAmount)}</span>
                  </Card>
                  <p className="mb-4 flex gap-2 rounded-[16px] bg-surface px-4 py-3 text-t15 text-sub">
                    <Icon name="info" size={20} className="mt-0.5" />
                    필요한 서류는 신청 뒤 담당 기관이 알려 드려요. 최종 지급은 심사로 정해져요.
                  </p>
                  {error && (
                    <p role="alert" className="mb-4 rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
                      {error.status === 409 ? '이미 신청한 지원금이에요. 내 신청에서 확인해 주세요.' : error.message}
                    </p>
                  )}
                  <div className="grid grid-cols-[1fr_2fr] gap-2">
                    <Button variant="gray" onClick={() => setConfirm(false)} disabled={busy}>
                      취소
                    </Button>
                    {error?.status === 409 ? (
                      <Button to="/applications">내 신청 보기</Button>
                    ) : (
                      <Button onClick={apply} loading={busy}>
                        신청하기
                      </Button>
                    )}
                  </div>
                </Sheet>
              )}
            </>
          )
        }}
      </Async>
    </Screen>
  )
}
