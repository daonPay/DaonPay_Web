import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, placeApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { PLACE_STATUS, PROPOSAL_STATUS, date } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Chips, Field, Input, Spinner, Status } from '../../components/ui/kit'
import { AdminTitle } from './adminUi'

const TABS = [
  ['PENDING', '검토 대기'],
  ['APPROVED', '승인'],
  ['REJECTED', '반려'],
  ['', '전체'],
]
const EXAMPLES = ['집중호우로 구지면 일대 침수, 도로 통제', '현풍읍 상가 화재로 주변 출입 통제', '태풍 북상 중, 아직 피해 없음']

// AI 사용처 제안: 재난 상황을 적으면 지역 안의 장소마다 "운영 유지/일시 중단" 제안을 만들어요.
// 승인해야 실제 운영 상태가 바뀌어요. (지금 서버는 규칙 기반 데모 판단기: '침수·화재·붕괴·폐쇄·통제' 단어를 봐요)
export default function AdminProposals() {
  const { notify } = useSettings()
  const [tab, setTab] = useState('PENDING')
  const [region, setRegion] = useState('달성군')
  const [situation, setSituation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const list = useApi(qk.proposals(tab), () => adminApi.proposals(tab || undefined))

  // 제안에는 장소 번호만 있어서 이름을 따로 불러와요
  const ids = [...new Set((list.data ?? []).map((p) => p.placeId))]
  const names = useApi(
    qk.placeNames(ids),
    () => Promise.all(ids.map((id) => placeApi.get(id).then((p) => [id, p]).catch(() => [id, null]))).then(Object.fromEntries),
    { enabled: ids.length > 0 },
  )

  const create = async (e) => {
    e.preventDefault()
    if (!region.trim() || !situation.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const made = await adminApi.createProposals(region.trim(), situation.trim())
      notify(made?.length ? `제안 ${made.length}건을 만들었어요. 검토해 주세요.` : '이 지역에 등록된 장소가 없어요.')
      setSituation('')
      setTab('PENDING')
      list.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sorted = [...(list.data ?? [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return (
    <>
      <AdminTitle title="AI 사용처 제안" desc="재난 상황을 적으면 지역 안의 사용처·대피소마다 운영을 이어 갈지, 잠시 멈출지 제안해요." />

      <Card className="flex flex-col gap-4 p-6">
        <form onSubmit={create} className="grid gap-4 md:grid-cols-[220px_1fr_auto] md:items-end">
          <Field label="지역" hint="시·도 또는 시·군·구 이름 그대로">
            <Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예: 달성군" maxLength={60} />
          </Field>
          <Field label="재난 상황" hint="&nbsp;">
            <Input value={situation} onChange={(e) => setSituation(e.target.value)} placeholder="예: 집중호우로 구지면 일대 침수, 도로 통제" maxLength={1000} />
          </Field>
          <div className="flex flex-col gap-2">
            <Button type="submit" icon="shield" loading={busy} disabled={!region.trim() || !situation.trim()}>
              제안 받기
            </Button>
            <span className="text-t14">&nbsp;</span>
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-t14 text-sub">예시</span>
          {EXAMPLES.map((x) => (
            <button key={x} type="button" onClick={() => setSituation(x)} className="rounded-full bg-sky-50 px-3 py-1.5 text-t14 font-medium text-brand hover:bg-sky-100">
              {x}
            </button>
          ))}
        </div>
        {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
      </Card>

      <Chips items={TABS} value={tab} onChange={setTab} />

      {list.loading && !list.data ? (
        <Card className="grid place-items-center p-10 text-brand">
          <Spinner />
        </Card>
      ) : list.error ? (
        <Card className="p-6 text-t15 text-danger">{list.error.message}</Card>
      ) : sorted.length === 0 ? (
        <Card className="px-6 py-10 text-center text-t15 text-sub">{tab === 'PENDING' ? '검토할 제안이 없어요. 위에서 재난 상황을 넣어 제안을 받아 보세요.' : '제안이 없어요.'}</Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {sorted.map((p) => (
            <ProposalCard key={p.proposalId} p={p} place={names.data?.[p.placeId]} onDone={list.reload} />
          ))}
        </div>
      )}
    </>
  )
}

function ProposalCard({ p, place, onDone }) {
  const { notify } = useSettings()
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(null)
  const [showAudit, setShowAudit] = useState(false)
  const audits = useApi(qk.proposalAudits(p.proposalId), () => adminApi.proposalAudits(p.proposalId), { enabled: showAudit })
  const st = PROPOSAL_STATUS[p.status] ?? { label: p.status, tone: 'gray' }
  const now = place?.status
  const next = p.suggestedStatus
  const change = now && next && now !== next

  const review = async (approved) => {
    setBusy(approved ? 'ok' : 'no')
    try {
      await adminApi.reviewProposal(p.proposalId, approved, comment.trim() || undefined)
      notify(approved ? (change ? `승인했어요. ${place?.placeName ?? '장소'}이(가) ${PLACE_STATUS[next]?.label}(으)로 바뀌었어요.` : '승인했어요.') : '반려했어요.')
      onDone()
    } catch (e) {
      notify(e.message)
      setBusy(null)
    }
  }

  return (
    <Card className={`flex flex-col gap-4 p-5 ${change && p.status === 'PENDING' ? 'ring-2 ring-point/40' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link to={`/admin/places/${p.placeId}`} className="truncate text-t17 font-bold text-ink-strong hover:text-brand">
            {place?.placeName ?? `장소 #${p.placeId}`}
          </Link>
          <span className="text-t13 text-sub">
            {p.region} · {date(p.createdAt, { time: true })}
          </span>
        </div>
        <Status tone={st.tone}>{st.label}</Status>
      </div>

      <div className="flex items-center gap-3 rounded-[16px] bg-sky-50 px-4 py-3">
        <span className="text-t14 text-sub">제안</span>
        <span className="text-t15 font-bold text-ink">{PLACE_STATUS[now]?.label ?? '지금 상태'}</span>
        <Icon name="arrowRight" size={18} className="text-sky-400" />
        <span className={`text-t15 font-bold ${change ? 'text-point' : 'text-brand'}`}>{PLACE_STATUS[next]?.label ?? next}</span>
        {!change && <span className="text-t13 text-sub">(그대로)</span>}
      </div>

      <p className="text-t15 text-ink">{p.reason}</p>

      {p.status === 'PENDING' ? (
        <div className="flex flex-col gap-2">
          <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="검토 메모 (선택)" maxLength={500} className="h-12" />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="gray" size="md" onClick={() => review(false)} loading={busy === 'no'} disabled={!!busy}>
              반려
            </Button>
            <Button size="md" icon="check" onClick={() => review(true)} loading={busy === 'ok'} disabled={!!busy}>
              승인
            </Button>
          </div>
        </div>
      ) : (
        p.reviewComment && <p className="rounded-[12px] bg-surface px-3 py-2 text-t14 text-sub">메모: {p.reviewComment}</p>
      )}

      <button type="button" onClick={() => setShowAudit((s) => !s)} className="flex items-center gap-1 self-start text-t13 font-bold text-sub hover:text-brand">
        <Icon name={showAudit ? 'chevronDown' : 'chevronRight'} size={16} /> 판단 기록 ({p.provider})
      </button>
      {showAudit && (
        <div className="flex flex-col gap-2 rounded-[12px] bg-surface p-3 text-t13 text-sub">
          {audits.loading && !audits.data ? (
            <Spinner className="size-4" />
          ) : (
            (audits.data ?? []).map((a) => (
              <div key={a.auditId} className="flex flex-col gap-0.5">
                <span>
                  <b className="text-ink">입력</b> {a.requestSummary}
                </span>
                <span>
                  <b className="text-ink">결과</b> {a.responseSummary}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </Card>
  )
}
