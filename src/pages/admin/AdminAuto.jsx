import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { automationApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { REGIONS, shortRegion } from '../../api/labels'
import { qk } from '../../api/queryKeys'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, IconBox, Input, Pill, Spinner } from '../../components/ui/kit'
import { AdminTitle } from './adminUi'
import { AreaGrantList, DistrictPicker } from './areaGrants'

// 자동 운영
// 관리자가 사용처·대피소·지원금을 하나씩 등록하지 않아도 되게, 서버가 정부 공공데이터를 정해진 시간마다 받아 와서 채워요.
// 이 화면은 그 일을 켜고 끄고, 지역을 고르고, 지금 바로 받아 오고, 무엇이 바뀌었는지 보는 곳이에요.
const JOBS = {
  PLACES: {
    title: '사용처 자동 등록',
    icon: 'store',
    source: '소상공인시장진흥공단 상가(상권)정보',
    what: '고른 지역의 약국·편의점·슈퍼마켓을 자동으로 등록하고, 문 닫은 가게는 사용처에서 닫아요.',
    schedule: '매일 새벽 3시',
    regions: true,
  },
  SHELTERS: {
    title: '대피소 자동 등록',
    icon: 'shield',
    tone: 'point',
    source: '행정안전부 민방위대피시설 조회서비스',
    what: '고른 지역의 민방위 대피시설을 자동으로 등록해요. 운영하지 않는 곳은 닫아요.',
    schedule: '매주 월요일 새벽 4시',
    regions: true,
  },
  SATELLITE: {
    title: '위성 재난 감지 → 자동 지급',
    icon: 'fire',
    tone: 'danger',
    source: '재난 전·후 위성사진 + AI 변화 감지 모델',
    what: '고른 지역의 재난 전·후 위성사진을 AI가 비교해 위험도가 기준 이상이면, 그 시·군·구에 산다고 가입한 회원 모두에게 지원금을 보내요. 한 명씩 넣지 않아도 되고, 주민이 신청하지 않아도 돼요.',
    schedule: '정해진 시간마다',
    regions: true,
    autoApply: { label: '자동 지급', desc: '끄면 ‘지급 대기’에 올려 두고, 관리자가 아래에서 승인하면 보내요.', on: '자동 지급을 켰어요. 재난 지역이 감지되면 바로 보내요.', off: '자동 지급을 껐어요. 지급 대기에서 승인해 주세요.' },
    grantSettings: true,
    managed: { label: '지원금 받은 회원', unit: '명' },
  },
  DISASTERS: {
    title: '재난문자 감지 → 사용처 자동 대응',
    icon: 'alert',
    tone: 'warn',
    source: '행정안전부 긴급재난문자 + 규칙 기반 위험도 판단',
    what: '재난문자가 오면 그 지역의 위험한 사용처를 잠시 닫자는 제안을 자동으로 만들어요. 자동 승인을 켜면 바로 반영해요.',
    schedule: '5분마다',
    autoApply: { label: '제안 자동 승인', desc: '끄면 제안만 만들고, 관리자가 ‘AI 사용처 제안’에서 승인해요.', on: '자동 승인을 켰어요.', off: '자동 승인을 껐어요. 제안은 직접 승인해 주세요.' },
  },
  PROGRAMS: {
    title: '지원금 프로그램 자동 등록',
    icon: 'gift',
    tone: 'ok',
    source: '행정안전부 대한민국 공공서비스(혜택) 정보',
    what: '재난·생활안정 관련 지원금을 자동으로 가져와 이름·대상·기한을 채워요. 사용자의 ‘받을 수 있는 지원금’에도 바로 보여요.',
    schedule: '매일 새벽 5시',
  },
}
const ORDER = ['SATELLITE', 'DISASTERS', 'PLACES', 'SHELTERS', 'PROGRAMS']

const when = (iso) =>
  iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '아직 안 함'

function resultText(r) {
  if (!r) return '아직 실행 기록이 없어요'
  const parts = [
    r.added && `새로 ${r.added}`,
    r.updated && `바뀜 ${r.updated}`,
    r.closed && `닫음 ${r.closed}`,
    r.failed && `실패 ${r.failed}`,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : '바뀐 것 없음'
}

export default function AdminAuto() {
  const { notify } = useSettings()
  const queryClient = useQueryClient()
  const jobs = useApi(qk.automation, () => automationApi.jobs())
  const alerts = useApi(qk.disasterAlerts, () => automationApi.alerts(0, 8))
  const notReady = jobs.error && (jobs.error.status === 404 || jobs.error.status >= 500)
  const byJob = Object.fromEntries((Array.isArray(jobs.data) ? jobs.data : []).map((j) => [j.job, j]))
  // 서버가 알려 준 작업만 카드로 보여 주고, 아직 없는 작업은 한 줄로 알려요
  const shown = jobs.data ? ORDER.filter((k) => byJob[k]) : ORDER
  const later = jobs.data ? ORDER.filter((k) => !byJob[k]) : []

  // 바꾼 뒤에는 자동 운영 목록과, 그 결과가 보이는 화면(사용처·대피소·제안·지원금)을 새로 고쳐요
  const refresh = (job) => {
    queryClient.invalidateQueries({ queryKey: qk.automation })
    if (job === 'PLACES' || job === 'SHELTERS') queryClient.invalidateQueries({ queryKey: ['places'] })
    if (job === 'DISASTERS') {
      queryClient.invalidateQueries({ queryKey: ['admin', 'proposals'] })
      queryClient.invalidateQueries({ queryKey: qk.disasterAlerts })
    }
    if (job === 'PROGRAMS') queryClient.invalidateQueries({ queryKey: ['benefits'] })
    if (job === 'SATELLITE') queryClient.invalidateQueries({ queryKey: ['admin', 'area-grants'] })
    queryClient.invalidateQueries({ queryKey: qk.adminStats })
  }

  return (
    <>
      <AdminTitle title="자동 운영" desc="위성 영상과 정부 공공데이터를 정해진 시간마다 받아 와서, 재난 지역 지원금 지급과 사용처·대피소 관리를 자동으로 해요." />

      {notReady && (
        <Card className="flex items-start gap-3 bg-warn-soft p-5">
          <Icon name="info" size={22} className="mt-0.5 text-warn" />
          <div className="flex flex-col gap-1">
            <span className="text-t16 font-bold text-ink-strong">서버의 자동 운영 기능을 준비하고 있어요</span>
            <span className="text-t14 text-sub">
              백엔드에 자동 수집 API가 생기면 이 화면에서 바로 켜고 끌 수 있어요. (요청서: docs/자동운영API_요청서.md) 그 전에는 ‘실제 장소 가져오기’와 ‘시연 준비’로 직접 등록해 주세요.
            </span>
          </div>
        </Card>
      )}
      {jobs.error && !notReady && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{jobs.error.message}</p>}

      {/* 위성이 찾은 재난 지역의 지급 대기를 가장 먼저 보여 줘요 */}
      <AreaGrantList />

      <div className="grid gap-4 xl:grid-cols-2">
        {/* 서버 목록에 없는 작업은 아직 서버에서 만들지 않은 것이라 꺼 둬요 */}
        {shown.map((k) => (
          <JobCard key={k} jobKey={k} meta={JOBS[k]} job={byJob[k]} loading={jobs.loading} disabled={!!jobs.error || (!!jobs.data && !byJob[k])} notify={notify} onChanged={() => refresh(k)} />
        ))}
      </div>
      {later.length > 0 && (
        <p className="flex gap-2 px-1 text-t14 text-sub">
          <Icon name="info" size={18} className="mt-0.5 shrink-0" />
          {later.map((k) => JOBS[k].title).join(', ')}은(는) 서버에서 아직 준비 중이에요. 서버에 생기면 여기에 자동으로 나타나요.
        </p>
      )}

      <AlertFeed alerts={alerts} notify={notify} onCollected={() => queryClient.invalidateQueries({ queryKey: qk.disasterAlerts })} />
    </>
  )
}

function Switch({ on, onClick, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-brand' : 'bg-sky-100'}`}
    >
      <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
    </button>
  )
}

function JobCard({ jobKey, meta, job, loading, disabled, notify, onChanged }) {
  const [busy, setBusy] = useState(null) // 'run' | 'save'
  const [showLog, setShowLog] = useState(false)
  const regions = job?.regions ?? []
  const ok = job?.lastResult && !job?.lastError

  const update = async (body, msg) => {
    setBusy('save')
    try {
      await automationApi.update(jobKey, body)
      notify(msg)
      onChanged()
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(null)
    }
  }
  const run = async () => {
    setBusy('run')
    try {
      const r = await automationApi.run(jobKey)
      // 서버는 실행 뒤의 작업 상태({ lastResult, lastError, ... })를 돌려줘요
      notify(`${meta.title}: ${r?.lastError ? `실패 · ${r.lastError}` : resultText(r?.lastResult ?? r)}`)
      onChanged()
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(null)
    }
  }
  const toggleRegion = (r) => update({ regions: regions.includes(r) ? regions.filter((x) => x !== r) : [...regions, r] }, `${shortRegion(r)} 지역을 ${regions.includes(r) ? '뺐어요' : '넣었어요'}.`)

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <IconBox name={meta.icon} tone={meta.tone ?? 'brand'} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-t18 font-bold text-ink-strong">{meta.title}</span>
          <span className="text-t13 text-sub">자료: {meta.source}</span>
        </div>
        <Switch
          on={job?.enabled}
          disabled={disabled || loading || !!busy}
          label={`${meta.title} 켜기`}
          onClick={() => update({ enabled: !job?.enabled }, `${meta.title}을(를) ${job?.enabled ? '껐어요' : '켰어요'}.`)}
        />
      </div>

      <p className="text-t15 leading-relaxed text-ink">{meta.what}</p>

      <div className="grid grid-cols-3 gap-2 rounded-[16px] bg-sky-50/70 p-3 text-center">
        <Stat label="주기" value={job?.schedule ?? meta.schedule} />
        <Stat label="마지막 실행" value={loading ? '…' : when(job?.lastRunAt)} />
        <Stat
          label={meta.managed?.label ?? '자동 관리 중'}
          value={job?.totalManaged != null ? `${job.totalManaged.toLocaleString('ko-KR')}${meta.managed?.unit ?? '곳'}` : '-'}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {job?.lastError ? <Pill tone="danger">실패</Pill> : ok ? <Pill tone="ok">정상</Pill> : <Pill tone="gray">기록 없음</Pill>}
        <span className="text-t14 text-sub">{job?.lastError || resultText(job?.lastResult)}</span>
      </div>

      {meta.regions && (
        <div className="flex flex-col gap-2">
          <span className="text-t14 font-bold text-sub">
            {jobKey === 'SATELLITE' ? '살펴볼 지역' : '받아 올 지역'} {regions.length ? `(${regions.length}곳)` : `(고르지 않으면 ${jobKey === 'SATELLITE' ? '살펴보지' : '받아 오지'} 않아요)`}
          </span>
          {jobKey === 'SATELLITE' ? (
            <AreaRegions regions={regions} disabled={disabled || !!busy} onChange={(next, msg) => update({ regions: next }, msg)} />
          ) : (
          <div className="flex flex-wrap gap-1.5">
            {REGIONS.map((r) => {
              const on = regions.includes(r)
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled || !!busy}
                  onClick={() => toggleRegion(r)}
                  className={`rounded-full px-3 py-1.5 text-t13 font-bold disabled:opacity-40 ${on ? 'bg-brand text-white' : 'bg-white text-sub ring-1 ring-sky-100'}`}
                >
                  {shortRegion(r)}
                </button>
              )
            })}
          </div>
          )}
        </div>
      )}

      {meta.grantSettings && <GrantSettings job={job} disabled={disabled || !!busy} onSave={(body) => update(body, '지급 기준을 저장했어요.')} />}

      {meta.autoApply && (
        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-white p-3 ring-1 ring-sky-100">
          <span className="flex flex-col">
            <span className="text-t15 font-bold text-ink">{meta.autoApply.label}</span>
            <span className="text-t13 text-sub">{meta.autoApply.desc}</span>
          </span>
          <Switch
            on={job?.autoApply}
            disabled={disabled || !!busy}
            label={meta.autoApply.label}
            onClick={() => update({ autoApply: !job?.autoApply }, job?.autoApply ? meta.autoApply.off : meta.autoApply.on)}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="md" icon="refresh" onClick={run} loading={busy === 'run'} disabled={disabled || !!busy}>
          {jobKey === 'SATELLITE' ? '지금 살펴보기' : '지금 받아 오기'}
        </Button>
        <Button size="md" variant="sky" icon="list" onClick={() => setShowLog((v) => !v)} disabled={disabled}>
          {showLog ? '기록 닫기' : '실행 기록'}
        </Button>
      </div>
      {showLog && <JobLogs jobKey={jobKey} />}
    </Card>
  )
}

// 위성이 살펴볼 지역: 서버는 '경상북도 의성군'처럼 시·도와 시·군·구를 함께 받아요
function AreaRegions({ regions, disabled, onChange }) {
  const [pick, setPick] = useState({ region: '경상북도', district: '' })
  const name = pick.district ? `${pick.region} ${pick.district}` : ''
  const short = (r) => r.split(' ').slice(-2).map((x, i) => (i === 0 ? shortRegion(x) : x)).join(' ')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {regions.map((r) => (
          <button
            key={r}
            type="button"
            disabled={disabled || regions.length === 1}
            onClick={() => onChange(regions.filter((x) => x !== r), `${short(r)}을(를) 뺐어요.`)}
            aria-label={`${r} 빼기`}
            title={regions.length === 1 ? '한 곳은 남겨 두어야 해요' : '누르면 빼요'}
            className="flex items-center gap-1 rounded-full bg-brand px-3 py-1.5 text-t13 font-bold text-white disabled:opacity-70"
          >
            {short(r)} {regions.length > 1 && <Icon name="x" size={14} />}
          </button>
        ))}
      </div>
      <DistrictPicker value={pick} onChange={setPick} disabled={disabled} />
      <Button
        size="md"
        variant="sky"
        icon="plus"
        disabled={disabled || !name || regions.includes(name)}
        onClick={() => onChange([...regions, name], `${short(name)}을(를) 넣었어요.`)}
      >
        {name ? `${short(name)} 넣기` : '시·군·구를 골라 주세요'}
      </Button>
    </div>
  )
}

// 위성 자동 지급 기준: 한 사람에게 보낼 금액, 위험도가 어느 단계부터 보낼지
const LEVELS = [
  ['HIGH', '높음만'],
  ['MEDIUM', '보통 이상'],
]
function GrantSettings({ job, disabled, onSave }) {
  const [amount, setAmount] = useState(String(job?.amountPerPerson ?? 300000))
  const [level, setLevel] = useState(job?.minRiskLevel ?? 'HIGH')
  const changed = Number(amount) !== (job?.amountPerPerson ?? 300000) || level !== (job?.minRiskLevel ?? 'HIGH')
  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-white p-3 ring-1 ring-sky-100">
      <span className="text-t15 font-bold text-ink">지급 기준</span>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-t13 text-sub">한 사람에게 (원)</span>
          <Input type="number" inputMode="numeric" min={0} step={10000} value={amount} disabled={disabled} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-t13 text-sub">위성 위험도가</span>
          <div className="flex gap-2">
            {LEVELS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                disabled={disabled}
                onClick={() => setLevel(k)}
                className={`h-12 flex-1 rounded-[12px] text-t15 font-bold ${level === k ? 'bg-brand text-white' : 'bg-sky-50 text-sub'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {changed && (
        <Button size="md" variant="soft" icon="check" disabled={disabled || !(Number(amount) > 0)} onClick={() => onSave({ amountPerPerson: Number(amount), minRiskLevel: level })}>
          기준 저장
        </Button>
      )}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="text-t12 text-sub">{label}</span>
      <span className="truncate text-t14 font-bold text-ink-strong">{value}</span>
    </span>
  )
}

function JobLogs({ jobKey }) {
  const logs = useApi(qk.automationLogs(jobKey), () => automationApi.logs(jobKey))
  const list = logs.data?.content ?? (Array.isArray(logs.data) ? logs.data : [])
  if (logs.loading)
    return (
      <div className="grid place-items-center py-4 text-brand">
        <Spinner />
      </div>
    )
  if (logs.error) return <p className="text-t14 text-danger">{logs.error.message}</p>
  if (!list.length) return <p className="text-t14 text-sub">아직 실행 기록이 없어요.</p>
  return (
    <ul className="divide-y divide-sky-100 rounded-[14px] bg-white ring-1 ring-sky-100">
      {list.map((l, i) => (
        <li key={l.logId ?? i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-t14">
          <span className="text-sub">
            {when(l.runAt)} · {l.trigger === 'MANUAL' ? '직접' : '자동'}
          </span>
          <span className={l.failed ? 'font-bold text-danger' : 'text-ink'}>{l.message || resultText(l)}</span>
        </li>
      ))}
    </ul>
  )
}

const ACTION_TEXT = {
  PROPOSAL_CREATED: (a) => (a.count ? `자동 대응 ${a.count}건 (지원금·알림)` : '알림만 보냄'),
  AUTO_APPROVED: (a) => `자동 승인으로 ${a.count ?? 1}곳 닫음`,
  PROGRAM_LINKED: () => '관련 지원금 연결',
  NONE: () => '조치 없음 (안내 문자)',
}

function AlertFeed({ alerts, notify, onCollected }) {
  const [busy, setBusy] = useState(false)
  const list = alerts.data?.content ?? (Array.isArray(alerts.data) ? alerts.data : [])
  if (alerts.error && alerts.error.status === 404) return null
  const collect = async () => {
    setBusy(true)
    try {
      const r = await automationApi.collectAlerts()
      notify(r?.added ? `새 재난문자 ${r.added}건을 받아 왔어요.` : '새로 받은 재난문자가 없어요.')
      onCollected()
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-t18 font-bold text-ink-strong">최근 감지한 재난문자</h2>
        <Button size="md" variant="sky" icon="refresh" loading={busy} disabled={busy} onClick={collect}>
          지금 받아 오기
        </Button>
      </div>
      {alerts.error && <p className="text-t14 text-danger">{alerts.error.message}</p>}
      {!alerts.loading && !alerts.error && !list.length && <Card className="px-5 py-6 text-center text-t15 text-sub">아직 받은 재난문자가 없어요.</Card>}
      {list.length > 0 && (
      <Card className="divide-y divide-sky-100">
        {list.map((a) => (
          <div key={a.alertId} className="flex flex-col gap-1.5 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={a.level === '위급재난' || a.level === '긴급재난' ? 'danger' : 'warn'}>{a.level || '안전안내'}</Pill>
              {a.type && <Pill tone="sky">{a.type}</Pill>}
              <span className="text-t14 font-bold text-ink">{a.region}</span>
              <span className="ml-auto text-t13 text-mute">{when(a.sentAt)}</span>
            </div>
            <p className="line-clamp-2 text-t14 text-ink">{a.message}</p>
            {a.actions?.length > 0 && (
              <p className="flex flex-wrap gap-1.5">
                {a.actions.map((x, i) => (
                  <span key={i} className="flex items-center gap-1 text-t13 font-bold text-brand">
                    <Icon name="check" size={14} /> {(ACTION_TEXT[x.type] ?? (() => x.type))(x)}
                  </span>
                ))}
              </p>
            )}
          </div>
        ))}
      </Card>
      )}
    </section>
  )
}
