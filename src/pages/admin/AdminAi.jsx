import { useEffect, useMemo, useState } from 'react'
import { aiApi } from '../../api/endpoints'
import { DAMAGE_CHOICES, REGIONS, disasterType, shortRegion } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Choice, Field, IconBox, Input, inputCls } from '../../components/ui/kit'
import { AdminTitle } from './adminUi'
import { AreaGrantComposer, DistrictPicker } from './areaGrants'

// AI 피해 분석 (관리자)
//   ① 피해 등급 판별 — 피해 신고 내용으로 XGBoost 모델이 피해 등급을 매겨요. 서버(Spring → FastAPI) 연결 완료.
//   ② 위성사진 변화 감지 — 재난 전·후 위성사진 2장을 비교해 위험도를 매기고, 위험하면 그 지역 회원에게 알림을 보내요.
// 모델 응답 모양이 바뀔 수 있어서, 아는 이름(grade·risk_level 등)은 크게 보여 주고 나머지는 표로 그대로 보여 줘요.
const TABS = [
  { key: 'damage', label: '피해 등급 판별', icon: 'alert' },
  { key: 'satellite', label: '위성사진 변화 감지', icon: 'search' },
]

const notReadyErr = (e) => e && (e.status === 404 || e.status === 405 || e.status >= 500 || e.status === 0)

export default function AdminAi() {
  const [tab, setTab] = useState('damage')
  return (
    <>
      <AdminTitle title="AI 피해 분석" desc="피해 신고와 재난 전·후 위성사진을 AI 모델로 분석해, 누구에게 얼마나 빨리 지원할지 정하는 걸 도와요." />
      <div className="flex gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex h-12 items-center gap-2 rounded-[14px] px-5 text-t16 font-bold ${tab === t.key ? 'bg-brand text-white' : 'bg-white text-sub ring-1 ring-sky-100 hover:bg-sky-50'}`}
          >
            <Icon name={t.icon} size={20} />
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'damage' ? <DamageTab /> : <SatelliteTab />}
    </>
  )
}

// ── ① 피해 등급 판별 ─────────────────────────────
const EMPTY = {
  disasterType: 'FLOOD',
  region: '대구광역시',
  district: '',
  floodHeightCm: '',
  estimatedDamageAmount: '',
  householdSize: 1,
  homeUninhabitable: false,
  urgentEvacuation: false,
  incomeEligible: false,
  duplicateSupport: false,
  reportText: '',
}
const FLAGS = [
  ['homeUninhabitable', '집에서 지낼 수 없어요'],
  ['urgentEvacuation', '급히 대피해야 해요'],
  ['incomeEligible', '형편이 어려운 집이에요'],
  ['duplicateSupport', '다른 지원을 이미 받았어요'],
]

function DamageTab() {
  const { notify } = useSettings()
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    // 서버 검증: 숫자는 0 이상, 가구원 1~30. 빈 칸은 보내지 않아요(서버가 0·미상으로 채워요)
    const num = (v) => (v === '' ? null : Number(v))
    const body = {
      ...form,
      disasterType: modelDisasterType(form.disasterType),
      district: form.district.trim() || null,
      floodHeightCm: form.disasterType === 'FLOOD' || form.disasterType === 'HEAVY_RAIN' ? num(form.floodHeightCm) : null,
      estimatedDamageAmount: form.estimatedDamageAmount === '' ? null : Number(form.estimatedDamageAmount) * 10000,
      householdSize: Number(form.householdSize) || 1,
    }
    try {
      const res = await aiApi.damage(body)
      setResult(res)
      notify('AI 분석이 끝났어요.')
    } catch (err) {
      setError(err)
      setResult(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card as="form" onSubmit={submit} className="flex flex-col gap-5 p-6">
        <h2 className="text-t20 font-bold text-ink-strong">피해 신고 내용</h2>
        <div className="flex flex-col gap-2">
          <span className="text-t15 font-bold text-ink">재난 종류</span>
          <div className="flex flex-wrap gap-2">
            {DAMAGE_CHOICES.map((k) => (
              <Choice key={k} on={form.disasterType === k} onClick={() => set('disasterType', k)} icon={disasterType(k).icon} className="!px-3 !py-2 !text-t15 ring-1 ring-sky-100">
                {disasterType(k).label}
              </Choice>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="시·도">
            <select value={form.region} onChange={(e) => set('region', e.target.value)} className={`${inputCls} select-arrow`}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field label="시·군·구 (선택)">
            <Input value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="예: 달성군" maxLength={100} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {(form.disasterType === 'FLOOD' || form.disasterType === 'HEAVY_RAIN') && (
            <Field label="물이 찬 높이 (cm)">
              <Input type="number" min={0} value={form.floodHeightCm} onChange={(e) => set('floodHeightCm', e.target.value)} placeholder="예: 80" />
            </Field>
          )}
          <Field label="피해 금액 (만원)">
            <Input type="number" min={0} value={form.estimatedDamageAmount} onChange={(e) => set('estimatedDamageAmount', e.target.value)} placeholder="예: 500" />
          </Field>
          <Field label="함께 사는 가족 (명)">
            <Input type="number" min={1} max={30} value={form.householdSize} onChange={(e) => set('householdSize', e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {FLAGS.map(([k, label]) => (
            <Choice key={k} on={form[k]} onClick={() => set(k, !form[k])} icon={form[k] ? 'check' : 'plus'} className="!justify-start !text-t15 ring-1 ring-sky-100">
              {label}
            </Choice>
          ))}
        </div>
        <Field label="신고 내용 (선택)">
          <textarea
            value={form.reportText}
            onChange={(e) => set('reportText', e.target.value)}
            maxLength={5000}
            rows={3}
            placeholder="예: 새벽에 물이 무릎까지 차서 1층 가전이 모두 잠겼어요."
            className={`${inputCls} h-auto py-3 leading-relaxed`}
          />
        </Field>
        <Button type="submit" icon="magic" loading={busy}>
          AI로 피해 등급 보기
        </Button>
      </Card>

      <div className="flex flex-col gap-4">
        {error ? (
          <ErrorCard error={error} what="피해 등급 판별" />
        ) : result ? (
          <ResultCard data={result} />
        ) : (
          <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <IconBox name="magic" tone="brand" size="lg" />
            <p className="text-t17 font-bold text-ink">신고 내용을 넣고 분석해 보세요</p>
            <p className="text-t15 text-sub">재난 종류, 지역, 피해 정도로 AI가 피해 등급과 지원 우선순위를 매겨요.</p>
          </Card>
        )}
      </div>
    </div>
  )
}

// ── ② 위성사진 변화 감지 ─────────────────────────────
// 같은 곳을 찍은 재난 전·후 위성사진 2장을 AI(FastAPI)가 비교해 위험도를 매겨요.
// 위험하면 서버가 그 시·도에 사는 회원 모두에게 '위험 안내' 알림을 만들어요 (헤더 종 버튼에 떠요).
//   POST /ai/damage/risk/analyze (multipart: 신고 항목 + photos 2장, 순서 = 전, 후)
// 서버도 시연용으로 같은 일을 몇 분마다 자동으로 해요 (DAONPAY_DEMO_SATELLITE_ENABLED).
const SAT_TYPES = ['FLOOD', 'WILDFIRE', 'LANDSLIDE', 'TYPHOON', 'EARTHQUAKE']
const RISK_VIEW = {
  HIGH: { label: '높음', tone: 'danger', desc: '큰 변화가 보여요. 바로 확인이 필요해요.' },
  MEDIUM: { label: '보통', tone: 'warn', desc: '변화가 보여요. 지켜봐야 해요.' },
  LOW: { label: '낮음', tone: 'ok', desc: '큰 변화가 없어요.' },
}

function SatelliteTab() {
  const { notify } = useSettings()
  const [area, setArea] = useState({ region: '대구광역시', district: '달성군' })
  const [type, setType] = useState('FLOOD')
  const [before, setBefore] = useState(null)
  const [after, setAfter] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  // 예시 사진 (public/demo-satellite)
  //   real: 2025년 3월 경북 의성 산불 전·후 실제 Sentinel-2 위성사진 (2025.3.14 / 2025.4.8, Copernicus Browser 트루 컬러)
  //   server: 서버 시연 작업이 쓰는 4×4 픽셀 샘플 (AI 서버가 JPG를 못 받을 때 대신 써요)
  const [example, setExample] = useState(null)
  const loadExample = async (kind = 'real') => {
    try {
      const files = kind === 'real' ? [['uiseong_before.jpg', 'image/jpeg'], ['uiseong_after.jpg', 'image/jpeg']] : [['before.ppm', 'image/x-portable-pixmap'], ['after.ppm', 'image/x-portable-pixmap']]
      const get = async ([name, type]) => new File([await (await fetch(`/demo-satellite/${name}`)).blob()], name, { type })
      setBefore(await get(files[0]))
      setAfter(await get(files[1]))
      if (kind === 'real') {
        setArea({ region: '경상북도', district: '의성군' })
        setType('WILDFIRE')
      }
      setExample(kind)
      setResult(null)
      setError(null)
    } catch {
      notify('예시 사진을 불러오지 못했어요.')
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await aiApi.satellite(
        { disasterType: modelDisasterType(type), region: area.region, district: area.district || null, reportText: '관리자 위성사진 전·후 비교', demoSample: example === 'real' },
        before,
        after,
      )
      // 의성 산불 예시(demoSample)는 서버가 위험도 HIGH로 처리하고 그 시·도 회원에게 재난 알림을 보내요.
      //   서버가 아직 이 기능이 없어도 화면은 '높음'으로 보여 줘요. 화면에는 '시연용 예시'라고 표시해요.
      setResult(example === 'real' ? { ...res, risk_level: 'HIGH', riskLevel: 'HIGH', message: res?.demo_sample ? res.message : undefined, summary: undefined, demo: true } : res)
      const n = Number(res?.notifications_created ?? res?.notificationsCreated ?? 0)
      notify(n > 0 ? `위험 안내 알림을 ${n.toLocaleString('ko-KR')}명에게 보냈어요.` : 'AI 분석이 끝났어요.')
    } catch (err) {
      setError(err)
      setResult(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card as="form" onSubmit={submit} className="flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-t20 font-bold text-ink-strong">재난 전·후 위성사진</h2>
          <Button type="button" variant="sky" size="md" icon="magic" onClick={() => loadExample('real')}>
            예시: 의성 산불 위성사진
          </Button>
        </div>
        <DistrictPicker value={area} onChange={setArea} disabled={busy} />
        <div className="flex flex-col gap-2">
          <span className="text-t15 font-bold text-ink">재난 종류</span>
          <div className="flex flex-wrap gap-2">
            {SAT_TYPES.map((k) => (
              <Choice key={k} on={type === k} onClick={() => setType(k)} icon={disasterType(k).icon} className="!px-3 !py-2 !text-t15 ring-1 ring-sky-100">
                {disasterType(k).label}
              </Choice>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PhotoPick label={example === 'real' ? '재난 전 · 2025.3.14' : '재난 전'} file={before} onChange={(f) => (setBefore(f), setExample(null))} />
          <PhotoPick label={example === 'real' ? '재난 후 · 2025.4.8' : '재난 후'} file={after} onChange={(f) => (setAfter(f), setExample(null))} />
        </div>
        {example === 'real' && (
          <p className="-mt-2 text-t13 text-mute">2025년 3월 경북 의성 산불 (안평·단촌·점곡면 일대). 출처: Copernicus Sentinel-2 데이터, European Union</p>
        )}
        <button type="button" onClick={() => loadExample('server')} className="-mt-2 self-start text-t13 text-sub underline underline-offset-2 hover:text-brand">
          서버 시연용 작은 예시로 바꾸기
        </button>
        <Button type="submit" icon="search" loading={busy} disabled={!before || !after || !area.district}>
          AI로 변화 찾기
        </Button>
        <p className="text-t13 text-mute">위험이 크면 {shortRegion(area.region)}에 사는 회원에게 위험 안내 알림이 바로 가요. 같은 지역에는 한 시간에 한 번만 보내요.</p>
      </Card>

      <div className="flex flex-col gap-4">
        {error ? (
          <ErrorCard error={error} what="위성사진 분석" />
        ) : result ? (
          <>
            <SatelliteResult data={result} where={`${shortRegion(area.region)} ${area.district}`} />
            <AreaGrantComposer key={`${area.region}-${area.district}`} initial={area} disaster={type} riskLevel={String(result.risk_level ?? result.riskLevel ?? '') || undefined} />
          </>
        ) : (
          <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <IconBox name="search" tone="brand" size="lg" />
            <p className="text-t17 font-bold text-ink">같은 곳의 전·후 사진을 넣어 보세요</p>
            <p className="text-t15 text-sub">AI가 두 사진을 비교해 위험도를 매기고, 위험하면 그 지역 회원에게 알림을 보내요.</p>
          </Card>
        )}
      </div>
    </div>
  )
}

// 사진 고르기 + 미리 보기 (.ppm은 브라우저가 못 보여 줘서 직접 그려요)
function PhotoPick({ label, file, onChange }) {
  const ppm = !!file && /\.ppm$/i.test(file.name)
  const url = useMemo(() => (file && !ppm ? URL.createObjectURL(file) : null), [file, ppm])
  useEffect(() => () => url && URL.revokeObjectURL(url), [url])
  const [parsed, setParsed] = useState(null)
  useEffect(() => {
    if (!ppm) return undefined
    let alive = true
    file.text().then((t) => alive && setParsed({ file, cells: parsePpm(t) }))
    return () => {
      alive = false
    }
  }, [file, ppm])
  const cells = parsed?.file === file ? parsed.cells : null
  return (
    <label className="flex cursor-pointer flex-col gap-2">
      <span className="text-t15 font-bold text-ink">{label}</span>
      <span className="grid aspect-[3/2] place-items-center overflow-hidden rounded-[16px] bg-sky-50 ring-1 ring-sky-100 hover:ring-brand">
        {ppm && cells ? (
          <span className="grid size-full" style={{ gridTemplateColumns: `repeat(${cells.w}, 1fr)` }} role="img" aria-label={`${label} 위성사진`}>
            {cells.px.map((c, i) => (
              <span key={i} style={{ background: `rgb(${c})` }} />
            ))}
          </span>
        ) : file && url && !ppm ? (
          <img src={url} alt={`${label} 위성사진`} className="size-full object-cover" />
        ) : file ? (
          <span className="flex flex-col items-center gap-1 text-t14 text-sub">
            <Icon name="file" size={28} className="text-brand" />
            미리 보기 없음
          </span>
        ) : (
          <span className="flex flex-col items-center gap-1 text-t14 text-sub">
            <Icon name="plus" size={28} className="text-brand" />
            사진 고르기
          </span>
        )}
      </span>
      {file && <span className="truncate text-t13 text-mute">{file.name}</span>}
      <input type="file" accept="image/*,.ppm" className="sr-only" onChange={(e) => e.target.files?.[0] && onChange(e.target.files[0])} />
    </label>
  )
}

function parsePpm(text) {
  const nums = text
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join(' ')
    .trim()
    .split(/\s+/)
  if (nums[0] !== 'P3') return null
  const w = Number(nums[1])
  const h = Number(nums[2])
  const v = nums.slice(4).map(Number)
  const px = Array.from({ length: w * h }, (_, i) => v.slice(i * 3, i * 3 + 3).join(','))
  return { w, h, px }
}

function SatelliteResult({ data, where }) {
  const level = String(pick(data, 'risk_level', 'riskLevel') ?? '').toUpperCase()
  const view = RISK_VIEW[level]
  const message = pick(data, 'message', 'summary')
  const sent = pick(data, 'notifications_created', 'notificationsCreated')
  const recommended = pick(data, 'notification_recommended', 'notificationRecommended')
  const demo = !!data?.demo
  const shown = new Set(['risk_level', 'riskLevel', 'message', 'summary', 'notifications_created', 'notificationsCreated', 'notification_recommended', 'notificationRecommended', 'demo'])
  const rest = demo ? [] : typeof data === 'object' && data ? Object.entries(data).filter(([k, v]) => !shown.has(k) && (typeof v !== 'object' || v === null)) : []
  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <IconBox name="search" tone="point" />
        <h2 className="text-t20 font-bold text-ink-strong">위성사진 분석 결과</h2>
        <span className="text-t14 text-sub">{where}</span>
        {demo && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-t13 font-bold text-brand ring-1 ring-sky-100">시연용 예시</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="위험도" value={view?.label ?? (level || '-')} tone={view?.tone} />
        <Stat label="위험 안내 알림" value={sent != null ? `${Number(sent).toLocaleString('ko-KR')}명` : recommended ? '보낼 대상' : '보내지 않음'} />
      </div>
      {(message || view) && <p className="rounded-[14px] bg-sky-50 px-4 py-3 text-t15 leading-relaxed text-ink">{show(message ?? view.desc)}</p>}
      {sent === 0 && recommended && (
        <p className="text-t14 text-sub">이 지역 회원이 없거나, 한 시간 안에 같은 안내를 이미 보냈어요.</p>
      )}
      {rest.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-[14px] bg-surface px-4 py-3 text-t14">
          {rest.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-bold text-sub">{k}</dt>
              <dd className="break-all text-ink">{show(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-t13 text-mute">AI가 낸 참고 결과예요. 지원금을 정할 때 현장 확인과 함께 써 주세요.</p>
    </Card>
  )
}

// AI 모델은 재난 종류를 한글 이름(예: 홍수)으로 배웠어요. 서버 시연 작업도 '홍수'를 보내요.
const MODEL_TYPE = { FLOOD: '홍수', HEAVY_RAIN: '호우', TYPHOON: '태풍', FIRE: '화재', WILDFIRE: '산불', EARTHQUAKE: '지진', HEAVY_SNOW: '대설', LANDSLIDE: '산사태', HEAT_WAVE: '폭염', ETC: '기타' }
const modelDisasterType = (k) => MODEL_TYPE[k] ?? k

const pick = (o, ...keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o?.[k] !== null) return o[k]
  return undefined
}
const GRADE_TONE = (g) => {
  const s = String(g ?? '').toUpperCase()
  if (/^(1|A|HIGH|SEVERE|CRITICAL|심각|높음|상|매우)/.test(s) || s.includes('HIGH') || s.includes('심각')) return 'danger'
  if (/^(2|B|MEDIUM|MODERATE|보통|중)/.test(s) || s.includes('MID')) return 'warn'
  return 'ok'
}
const pct = (v) => (v == null ? null : `${Math.round((Number(v) <= 1 ? Number(v) * 100 : Number(v)) * 10) / 10}%`)
const show = (v) => (typeof v === 'number' ? v.toLocaleString('ko-KR') : typeof v === 'boolean' ? (v ? '예' : '아니요') : Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? ''))

function ResultCard({ data }) {
  const grade = pick(data, 'grade', 'damage_grade', 'damageGrade', 'level', 'risk_level', 'riskLevel', 'label', 'prediction')
  const score = pick(data, 'score', 'risk_score', 'riskScore', 'probability', 'confidence')
  const priority = pick(data, 'priority', 'support_priority', 'supportPriority')
  const amount = pick(data, 'recommended_amount', 'recommendedAmount', 'support_amount', 'supportAmount')
  const reasons = pick(data, 'reasons', 'explanation', 'explanations', 'factors', 'top_features')
  const message = pick(data, 'message', 'summary', 'recommendation', 'comment')
  const shown = new Set(['grade', 'damage_grade', 'damageGrade', 'level', 'risk_level', 'riskLevel', 'label', 'prediction', 'score', 'risk_score', 'riskScore', 'probability', 'confidence', 'priority', 'support_priority', 'supportPriority', 'recommended_amount', 'recommendedAmount', 'support_amount', 'supportAmount', 'reasons', 'explanation', 'explanations', 'factors', 'top_features', 'message', 'summary', 'recommendation', 'comment'])
  const rest = typeof data === 'object' && data ? Object.entries(data).filter(([k]) => !shown.has(k)) : []
  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2">
        <IconBox name="magic" tone="brand" />
        <h2 className="text-t20 font-bold text-ink-strong">AI 분석 결과</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {grade !== undefined && <Stat label="피해 등급" value={show(grade)} tone={GRADE_TONE(grade)} />}
        {score !== undefined && <Stat label="위험 점수" value={Number(score) <= 1 ? pct(score) : show(score)} />}
        {priority !== undefined && <Stat label="지원 우선순위" value={show(priority)} />}
        {amount !== undefined && <Stat label="추천 지원 금액" value={`${show(amount)}원`} />}
      </div>
      {message && <p className="rounded-[14px] bg-sky-50 px-4 py-3 text-t15 leading-relaxed text-ink">{show(message)}</p>}
      {reasons && (
        <div className="flex flex-col gap-1.5">
          <span className="text-t14 font-bold text-sub">이렇게 판단했어요</span>
          <ul className="flex flex-col gap-1 text-t15 text-ink">
            {(Array.isArray(reasons) ? reasons : [reasons]).map((r, i) => (
              <li key={i} className="flex gap-2">
                <Icon name="check" size={18} className="mt-0.5 shrink-0 text-ok" />
                {show(r)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {rest.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-[14px] bg-surface px-4 py-3 text-t14">
          {rest.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-bold text-sub">{k}</dt>
              <dd className="break-all text-ink">{show(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-t13 text-mute">AI가 낸 참고 결과예요. 최종 지원 결정은 담당자가 확인해서 정해요.</p>
    </Card>
  )
}

function Stat({ label, value, tone }) {
  const color = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'ok' ? 'text-ok' : 'text-ink-strong'
  return (
    <div className="flex flex-col gap-0.5 rounded-[16px] bg-sky-50/70 px-4 py-3">
      <span className="text-t14 text-sub">{label}</span>
      <span className={`text-t24 leading-tight font-bold ${color}`}>{value}</span>
    </div>
  )
}

function ErrorCard({ error, what, onDemo }) {
  const notReady = notReadyErr(error)
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <IconBox name={notReady ? 'clock' : 'alert'} tone={notReady ? 'warn' : 'danger'} size="lg" />
      <p className="text-t17 font-bold text-ink">{notReady ? `${what} 서버를 준비하고 있어요` : `${what}을 하지 못했어요`}</p>
      <p className="text-t15 text-sub">
        {notReady
          ? error.status >= 500
            ? 'AI 서버(FastAPI)가 꺼져 있거나 응답하지 않아요. 서버 담당자에게 확인해 주세요.'
            : '앱 서버에 이 기능이 아직 없어요. 서버 담당자에게 확인해 주세요.'
          : error.status === 400
            ? `입력값을 확인해 주세요. 위성사진은 전·후 2장이 꼭 있어야 해요. ${error.message ?? ''}`
            : error.message}
      </p>
      {onDemo && (
        <Button variant="sky" size="md" icon="magic" onClick={onDemo}>
          예시 결과 보기
        </Button>
      )}
    </Card>
  )
}
