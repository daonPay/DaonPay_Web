import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { districtsOf } from '../../api/districts'
import { areaGrantApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { REGIONS, disasterType, shortRegion, won } from '../../api/labels'
import { qk } from '../../api/queryKeys'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Field, IconBox, Input, Pill, Spinner, inputCls } from '../../components/ui/kit'

// 지역 지급
// 지원금이 필요한 사람에게 관리자가 한 명씩 넣어 주지 않아도 되게,
// 재난이 난 시·군·구에 산다고 가입한 회원 모두에게 한꺼번에 지원금을 보내요.
//   - 위성 자동 감지(자동 운영 → 위성 재난 감지)가 불탄 지역을 찾으면 서버가 만들어요.
//   - 관리자가 AI 위성 분석 결과를 보고 여기서 바로 보낼 수도 있어요.
// 서버 API는 요청 중이에요 (docs/지역지급API_요청서.md). 없으면 안내만 보여 줘요.

const notReady = (e) => e && (e.status === 404 || e.status === 405 || e.status >= 500 || e.status === 0)
const pct = (v) => (v == null ? null : `${Math.round((Number(v) <= 1 ? Number(v) * 100 : Number(v)) * 10) / 10}%`)
const when = (iso) => (iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')

const STATUS = {
  PENDING: { label: '지급 대기', tone: 'warn' },
  PAID: { label: '지급 완료', tone: 'ok' },
  REJECTED: { label: '반려', tone: 'gray' },
}
const SOURCE = { SATELLITE: '위성 자동 감지', MANUAL: '관리자 직접' }
const RISK_LABEL = { HIGH: '높음', MEDIUM: '보통', LOW: '낮음' }

// 시·도 + 시·군·구 고르기 (두 칸)
export function DistrictPicker({ value, onChange, disabled }) {
  const list = districtsOf(value.region)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="시·도">
        <select
          value={value.region}
          disabled={disabled}
          onChange={(e) => {
            const region = e.target.value
            const ds = districtsOf(region)
            onChange({ region, district: ds.length === 1 ? ds[0] : '' })
          }}
          className={`${inputCls} select-arrow`}
        >
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>
      <Field label="시·군·구">
        <select value={value.district} disabled={disabled} onChange={(e) => onChange({ ...value, district: e.target.value })} className={`${inputCls} select-arrow`}>
          <option value="">골라 주세요</option>
          {list.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}

// AI 위성 분석 결과 아래: "이 지역 주민에게 지원금 보내기"
export function AreaGrantComposer({ initial, riskLevel, burnRatio, burnedAreaHa, sampleId, disaster = 'WILDFIRE' }) {
  const { notify } = useSettings()
  const queryClient = useQueryClient()
  const [area, setArea] = useState(() => ({
    region: REGIONS.includes(initial?.region) ? initial.region : '경상북도',
    district: districtsOf(initial?.region).includes(initial?.district) ? initial.district : '',
  }))
  const [amount, setAmount] = useState('300000')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const ok = area.region && area.district
  const preview = useApi(qk.areaGrantPreview(area.region, area.district), () => areaGrantApi.preview(area.region, area.district), { enabled: !!ok })
  const count = preview.data?.targetCount
  const per = Number(amount) || 0
  const serverMissing = notReady(preview.error)

  const send = async () => {
    if (!confirm) return setConfirm(true)
    setBusy(true)
    try {
      const r = await areaGrantApi.create({
        region: area.region,
        district: area.district,
        disasterType: disaster,
        amountPerPerson: per,
        programName: `${area.district} ${disasterType(disaster).label} 피해 긴급 지원금`,
        source: 'MANUAL',
        riskLevel: riskLevel ?? null,
        burnRatio: burnRatio ?? null,
        burnedAreaHa: burnedAreaHa ?? null,
        sampleId: sampleId ?? null,
      })
      setDone(r)
      notify(`${shortRegion(area.region)} ${area.district} 주민 ${(r?.paidCount ?? r?.targetCount ?? count ?? 0).toLocaleString('ko-KR')}명에게 지원금을 보냈어요.`)
      queryClient.invalidateQueries({ queryKey: ['admin', 'area-grants'] })
      queryClient.invalidateQueries({ queryKey: qk.adminStats })
    } catch (e) {
      notify(notReady(e) ? '서버에 지역 지급 기능이 아직 없어요. 백엔드 담당자에게 요청서를 전달해 주세요.' : e.message)
    } finally {
      setBusy(false)
      setConfirm(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <IconBox name="gift" tone="ok" />
        <div className="flex flex-col">
          <h2 className="text-t20 font-bold text-ink-strong">이 지역 주민에게 지원금 보내기</h2>
          <span className="text-t14 text-sub">가입할 때 이 시·군·구에 산다고 적은 회원 모두에게 한 번에 보내요. 신청하지 않아도 돼요.</span>
        </div>
      </div>

      <DistrictPicker
        value={area}
        disabled={busy}
        onChange={(v) => {
          setArea(v)
          setConfirm(false)
          setDone(null)
        }}
      />
      <Field label="한 사람에게 보낼 금액 (원)">
        <Input type="number" inputMode="numeric" min={0} step={10000} value={amount} onChange={(e) => (setAmount(e.target.value), setConfirm(false), setDone(null))} />
      </Field>

      <div className="grid grid-cols-2 gap-2 rounded-[16px] bg-sky-50/70 p-3 text-center">
        <span className="flex flex-col gap-0.5">
          <span className="text-t13 text-sub">받을 회원</span>
          <span className="text-t20 font-bold text-ink-strong">
            {!ok ? '-' : preview.loading ? '…' : count != null ? `${count.toLocaleString('ko-KR')}명` : '확인 불가'}
          </span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-t13 text-sub">모두 합쳐서</span>
          <span className="text-t20 font-bold text-ink-strong">{count != null ? won(count * per) : '-'}</span>
        </span>
      </div>

      {serverMissing && (
        <p className="flex gap-2 rounded-[14px] bg-warn-soft px-4 py-3 text-t14 leading-relaxed text-ink">
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-warn" />
          서버에 지역 지급 기능을 요청했어요 (docs/지역지급API_요청서.md). 생기면 여기서 바로 보낼 수 있어요.
        </p>
      )}
      {done && (
        <p className="flex gap-2 rounded-[14px] bg-ok-soft px-4 py-3 text-t15 font-bold text-ok">
          <Icon name="check" size={20} className="shrink-0" />
          {(done.paidCount ?? done.targetCount ?? 0).toLocaleString('ko-KR')}명에게 {won(done.totalAmount ?? (done.paidCount ?? 0) * per)}을 보냈어요.
        </p>
      )}

      <Button icon="gift" loading={busy} disabled={!ok || per <= 0 || serverMissing || count === 0 || !!done} onClick={send} variant={confirm ? 'danger' : 'primary'}>
        {confirm ? `한 번 더 누르면 ${count != null ? `${count.toLocaleString('ko-KR')}명에게 ` : ''}보내요` : '이 지역 주민에게 보내기'}
      </Button>
      <p className="text-t13 text-mute">자동으로 보내려면 ‘자동 운영 → 위성 재난 감지 → 자동 지급’을 켜 주세요.</p>
    </Card>
  )
}

// 자동 운영 화면 아래: 지역 지급 기록 (지급 대기는 여기서 승인)
export function AreaGrantList() {
  const { notify } = useSettings()
  const queryClient = useQueryClient()
  const list = useApi(qk.areaGrants(), () => areaGrantApi.list())
  const [busy, setBusy] = useState(null)
  const items = list.data?.content ?? (Array.isArray(list.data) ? list.data : [])
  if (notReady(list.error) || (!list.loading && !list.error && !items.length)) return null

  const review = async (g, approved) => {
    setBusy(g.areaGrantId)
    try {
      const r = await areaGrantApi.review(g.areaGrantId, approved)
      notify(approved ? `${g.district} 주민 ${(r?.paidCount ?? g.targetCount ?? 0).toLocaleString('ko-KR')}명에게 지원금을 보냈어요.` : '지급하지 않기로 했어요.')
      queryClient.invalidateQueries({ queryKey: ['admin', 'area-grants'] })
      queryClient.invalidateQueries({ queryKey: qk.adminStats })
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-t18 font-bold text-ink-strong">재난 지역 지원금 지급</h2>
      {list.loading ? (
        <div className="grid place-items-center py-6 text-brand">
          <Spinner />
        </div>
      ) : list.error ? (
        <p className="text-t14 text-danger">{list.error.message}</p>
      ) : (
        <Card className="divide-y divide-sky-100">
          {items.map((g) => {
            const st = STATUS[g.status] ?? { label: g.status, tone: 'gray' }
            return (
              <div key={g.areaGrantId} className="flex flex-col gap-2 px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={st.tone}>{st.label}</Pill>
                  <Pill tone="sky">{SOURCE[g.source] ?? g.source}</Pill>
                  <span className="text-t16 font-bold text-ink-strong">
                    {shortRegion(g.region)} {g.district}
                  </span>
                  <span className="text-t14 text-sub">{disasterType(g.disasterType).label}</span>
                  <span className="ml-auto text-t13 text-mute">{when(g.detectedAt ?? g.createdAt)}</span>
                </div>
                <p className="text-t15 text-ink">
                  {(g.targetCount ?? 0).toLocaleString('ko-KR')}명 × {won(g.amountPerPerson)} = <b>{won(g.totalAmount ?? (g.targetCount ?? 0) * (g.amountPerPerson ?? 0))}</b>
                  {g.riskLevel && <span className="text-sub"> · 위성 위험도 {RISK_LABEL[g.riskLevel] ?? g.riskLevel}</span>}
                  {g.burnRatio != null && <span className="text-sub"> · 위성으로 본 불탄 비율 {pct(g.burnRatio)}</span>}
                  {g.burnedAreaHa != null && <span className="text-sub"> · 약 {Math.round(g.burnedAreaHa * 10) / 10}ha</span>}
                </p>
                {g.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="md" icon="check" loading={busy === g.areaGrantId} disabled={!!busy} onClick={() => review(g, true)}>
                      승인하고 보내기
                    </Button>
                    <Button size="md" variant="gray" disabled={!!busy} onClick={() => review(g, false)}>
                      보내지 않기
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </Card>
      )}
    </section>
  )
}
