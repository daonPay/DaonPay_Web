import { useState } from 'react'
import { adminApi, placeApi, userApi } from '../../api/endpoints'
import { INCOME_BRACKETS, REGIONS, disasterType, won } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Choice, Field, Input, Spinner, inputCls } from '../../components/ui/kit'
import { DEFAULT_CENTER, formatDistance } from '../../lib/geo'
import { saveGrantInfo } from '../../lib/grantInfo'
import { openWithHandoff } from '../../lib/handoff'
import { realSource, rememberCoords, reverseAddress, searchReal } from '../../lib/osm'
import { AdminTitle } from './adminUi'

// 시연 준비 한 번에
// 버튼 하나로: 근처 실제 가게 찾기 → 사용처 등록 → 가게 단말기 발급 → 체험 회원 만들기 → 지원금 지급
// 끝나면 단말기 코드·비밀키, 체험 회원 계정을 보여 주고, 로그인된 새 탭(사용자·단말기)을 바로 열어요.

const KINDS = [
  { key: 'CONVENIENCE', label: '편의점', icon: 'store', def: 2, max: 5 },
  { key: 'PHARMACY', label: '약국', icon: 'pill', def: 1, max: 5 },
  { key: 'MART', label: '마트', icon: 'cart', def: 1, max: 5 },
  { key: 'SHELTER', label: '대피소', icon: 'shield', def: 1, max: 3 },
]
const KIND_BY_LABEL = Object.fromEntries(KINDS.map((k) => [k.label, k.key]))
const RADIUS = 2000
const AMOUNTS = [300000, 500000, 1000000]
const DISASTERS = ['FLOOD', 'TYPHOON', 'FIRE', 'HEAVY_SNOW']

const STEPS = [
  { key: 'find', label: '근처 실제 가게 찾기', icon: 'search' },
  { key: 'place', label: '사용처 등록', icon: 'store' },
  { key: 'terminal', label: '가게 단말기 발급', icon: 'qr' },
  { key: 'member', label: '체험 회원 준비', icon: 'user' },
  { key: 'grant', label: '지원금 지급', icon: 'gift' },
]

const pad = (n) => String(n).padStart(2, '0')
const stamp = () => {
  const d = new Date()
  return `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`
}
// 체험 회원 비밀번호: 헷갈리는 글자(0·O·1·l) 없이 10자
const makePassword = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789'
  const buf = new Uint32Array(10)
  crypto.getRandomValues(buf)
  return Array.from(buf, (n) => abc[n % abc.length]).join('')
}
const inDays = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function AdminSetup() {
  const { notify } = useSettings()
  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [counts, setCounts] = useState(() => Object.fromEntries(KINDS.map((k) => [k.key, k.def])))
  const [memberMode, setMemberMode] = useState('new') // new | ids
  const [memberIds, setMemberIds] = useState('')
  const [amount, setAmount] = useState(1000000)
  // 서버 회원가입 필수값 (지원사업 맞춤 추천에 써요): 체험 회원은 어르신 기준으로 미리 채워 둬요
  const [demo, setDemo] = useState({ age: 72, region: '대구광역시', incomeBracket: 'LOWER_MIDDLE' })
  const [info, setInfo] = useState({
    programName: '재난 긴급생활지원금',
    disasterType: 'FLOOD',
    organization: '대구광역시 달성군',
    expiresAt: inDays(30),
    memo: '집중호우 피해 가구에 드리는 지원금이에요. 식료품·생필품·약 구매에 쓸 수 있어요.',
  })
  const set = (k) => (v) => setInfo((i) => ({ ...i, [k]: v }))

  const [status, setStatus] = useState({}) // step → { state: wait|run|ok|warn|fail, text }
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const ids = memberIds
    .split(/[\s,]+/)
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0)
  const canRun = !running && total > 0 && amount > 0 && (memberMode === 'new' || ids.length > 0)

  const step = (key, state, text) => setStatus((s) => ({ ...s, [key]: { state, text } }))

  const run = async () => {
    if (!canRun) return
    setRunning(true)
    setResult(null)
    setStatus(Object.fromEntries(STEPS.map((s) => [s.key, { state: 'wait' }])))
    const out = { places: [], terminals: [], members: [], grants: [], problems: [] }

    // 1) 근처 실제 가게 찾기 (이미 등록된 곳은 다시 등록하지 않고 그대로 써요)
    let picks = []
    let registered = new Map()
    try {
      step('find', 'run')
      const wanted = KINDS.filter((k) => counts[k.key] > 0).map((k) => k.key)
      const [found, list] = await Promise.all([searchReal(center, RADIUS, wanted), placeApi.list({ page: 0, size: 300 })])
      registered = new Map((list?.content ?? []).map((p) => [p.placeName, p]))
      for (const k of KINDS) {
        const near = found.filter((x) => KIND_BY_LABEL[x.kind] === k.key).sort((a, b) => a.distance - b.distance)
        picks.push(...near.slice(0, counts[k.key]))
      }
      const short = KINDS.filter((k) => counts[k.key] > picks.filter((x) => KIND_BY_LABEL[x.kind] === k.key).length).map((k) => k.label)
      step('find', picks.length ? (short.length ? 'warn' : 'ok') : 'fail', picks.length ? `${picks.length}곳을 찾았어요${short.length ? ` (${short.join('·')}은 근처에 부족해요)` : ''}` : `${formatDistance(RADIUS)} 안에서 찾은 곳이 없어요`)
    } catch (e) {
      step('find', 'fail', e.message)
      picks = []
    }

    // 2) 사용처 등록
    if (picks.length) {
      step('place', 'run')
      let made = 0
      for (const x of picks) {
        const had = registered.get(x.name)
        if (had) {
          out.places.push({ ...had, kind: x.kind, distance: x.distance, reused: true })
          continue
        }
        try {
          const addr = await reverseAddress(x.lat, x.lng, x.tags)
          if (!addr.sido || !addr.sigungu) throw new Error('주소를 찾지 못했어요')
          const p = await adminApi.createPlace({
            placeName: x.name.slice(0, 100),
            category: x.category,
            sido: addr.sido,
            sigungu: addr.sigungu.slice(0, 30),
            address: addr.address.slice(0, 200) || null,
            productNames: [],
          })
          rememberCoords([addr.sido, addr.sigungu, addr.address].filter(Boolean).join(' '), x.lat, x.lng)
          out.places.push({ ...p, kind: x.kind, distance: x.distance })
          made += 1
        } catch (e) {
          out.problems.push(`사용처 ${x.name}: ${e.message}`)
        }
        step('place', 'run', `${out.places.length}/${picks.length}`)
      }
      const reused = out.places.filter((p) => p.reused).length
      step('place', out.places.length ? (out.places.length < picks.length ? 'warn' : 'ok') : 'fail', `새로 ${made}곳${reused ? `, 이미 있던 ${reused}곳` : ''}`)
    } else {
      step('place', 'fail', '등록할 곳이 없어요')
    }

    // 3) 가게 단말기 발급 (대피소는 결제를 안 해서 빼요). 비밀키는 지금 한 번만 받을 수 있어요.
    const payable = out.places.filter((p) => p.category !== 'SHELTER')
    if (payable.length) {
      step('terminal', 'run')
      for (const p of payable) {
        try {
          const t = await adminApi.registerTerminal(`${p.placeName} 단말기`.slice(0, 50), p.placeId)
          out.terminals.push({ ...t, placeName: p.placeName })
        } catch (e) {
          out.problems.push(`단말기 ${p.placeName}: ${e.message}`)
        }
      }
      step('terminal', out.terminals.length ? (out.terminals.length < payable.length ? 'warn' : 'ok') : 'fail', `${out.terminals.length}대 발급`)
    } else {
      step('terminal', 'fail', '결제할 가게가 없어서 건너뛰었어요')
    }

    // 4) 체험 회원 준비
    step('member', 'run')
    if (memberMode === 'new') {
      const email = `demo${stamp()}@daonpay.com`
      const password = makePassword()
      try {
        const u = await userApi.signup({ email, password, name: '체험회원', ...demo })
        out.members.push({ userId: u.userId, email, password, name: u.name ?? '체험회원' })
        step('member', 'ok', `회원번호 ${u.userId}번을 만들었어요`)
      } catch (e) {
        step('member', 'fail', e.message)
      }
    } else {
      out.members = ids.map((userId) => ({ userId }))
      step('member', 'ok', `회원 ${ids.join(', ')}번`)
    }

    // 5) 지원금 지급 (+ 어떤 지원금인지 기록)
    if (out.members.length) {
      step('grant', 'run')
      const detail = Object.fromEntries(Object.entries(info).filter(([, v]) => v))
      for (const m of out.members) {
        try {
          const r = await adminApi.grant(m.userId, amount)
          saveGrantInfo(m.userId, { amount, ...detail })
          out.grants.push({ userId: m.userId, balance: r?.balance })
        } catch (e) {
          out.problems.push(`지원금 회원 ${m.userId}번: ${e.message}`)
        }
      }
      step('grant', out.grants.length ? (out.grants.length < out.members.length ? 'warn' : 'ok') : 'fail', `${out.grants.length}명에게 ${won(amount)}`)
    } else {
      step('grant', 'fail', '지급할 회원이 없어요')
    }

    setResult(out)
    setRunning(false)
    notify(out.problems.length ? '시연 준비를 마쳤어요. 실패한 항목을 확인해 주세요.' : '시연 준비를 모두 마쳤어요.')
  }

  return (
    <>
      <AdminTitle
        title="시연 준비 한 번에"
        desc="버튼 하나로 근처 실제 가게 등록, 가게 단말기 발급, 체험 회원 지원금 지급까지 끝내요."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        {/* 설정 */}
        <Card className="flex flex-col gap-6 p-6">
          <Group n={1} title="어디 근처 가게로 할까요?">
            <div className="flex flex-wrap gap-2">
              <Choice on={center.label === DEFAULT_CENTER.label} icon="pin" onClick={() => setCenter(DEFAULT_CENTER)}>
                {DEFAULT_CENTER.label}
              </Choice>
              <Choice
                on={center.label === '내 위치'}
                icon="user"
                onClick={() =>
                  navigator.geolocation?.getCurrentPosition(
                    (p) => setCenter({ lat: p.coords.latitude, lng: p.coords.longitude, label: '내 위치' }),
                    () => notify('내 위치를 찾지 못했어요.'),
                  )
                }
              >
                내 위치
              </Choice>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {KINDS.map((k) => (
                <Counter
                  key={k.key}
                  icon={k.icon}
                  label={k.label}
                  value={counts[k.key]}
                  max={k.max}
                  onChange={(v) => setCounts((c) => ({ ...c, [k.key]: v }))}
                />
              ))}
            </div>
            <p className="text-t13 text-mute">
              {formatDistance(RADIUS)} 안에서 가까운 곳부터 골라요. 이미 등록된 곳은 다시 등록하지 않아요. 장소 정보: {realSource() === 'kakao' ? '카카오맵' : '오픈스트리트맵'}
            </p>
          </Group>

          <Group n={2} title="누구에게 지원금을 줄까요?">
            <div className="grid grid-cols-2 gap-2">
              <Choice on={memberMode === 'new'} icon="plus" onClick={() => setMemberMode('new')}>
                체험 회원 새로 만들기
              </Choice>
              <Choice on={memberMode === 'ids'} icon="user" onClick={() => setMemberMode('ids')}>
                있는 회원번호
              </Choice>
            </div>
            {memberMode === 'ids' ? (
              <Field label="회원번호 (여러 명은 쉼표로)">
                <Input value={memberIds} onChange={(e) => setMemberIds(e.target.value)} placeholder="예: 3, 5" inputMode="numeric" />
              </Field>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-t14 text-sub">이메일과 비밀번호를 자동으로 만들고, 끝나면 보여 드려요. 지원금 맞춤 추천에 쓸 정보도 넣어요.</p>
                <div className="grid grid-cols-[6rem_1fr_1fr] gap-2">
                  <Field label="나이">
                    <Input type="number" min={0} max={130} value={demo.age} onChange={(e) => setDemo((d) => ({ ...d, age: Number(e.target.value) }))} />
                  </Field>
                  <Field label="사는 곳">
                    <select value={demo.region} onChange={(e) => setDemo((d) => ({ ...d, region: e.target.value }))} className={`${inputCls} select-arrow`}>
                      {REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="소득 구간">
                    <select value={demo.incomeBracket} onChange={(e) => setDemo((d) => ({ ...d, incomeBracket: e.target.value }))} className={`${inputCls} select-arrow`}>
                      {INCOME_BRACKETS.map((b) => (
                        <option key={b.key} value={b.key}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <span className="text-t15 font-bold text-ink">금액</span>
              <div className="grid grid-cols-3 gap-2">
                {AMOUNTS.map((a) => (
                  <Choice key={a} on={amount === a} onClick={() => setAmount(a)}>
                    {won(a)}
                  </Choice>
                ))}
              </div>
            </div>
          </Group>

          <Group n={3} title="어떤 지원금인가요?">
            <Field label="지원금 이름">
              <Input value={info.programName} onChange={(e) => set('programName')(e.target.value)} maxLength={40} />
            </Field>
            <div className="grid grid-cols-4 gap-2">
              {DISASTERS.map((d) => (
                <Choice key={d} on={info.disasterType === d} icon={disasterType(d).icon} onClick={() => set('disasterType')(d)} className="!px-2 !text-t14">
                  {disasterType(d).label}
                </Choice>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="지급 기관">
                <Input value={info.organization} onChange={(e) => set('organization')(e.target.value)} maxLength={30} />
              </Field>
              <Field label="사용 기한">
                <Input type="date" value={info.expiresAt} onChange={(e) => set('expiresAt')(e.target.value)} />
              </Field>
            </div>
          </Group>

          <Button icon="magic" onClick={run} loading={running} disabled={!canRun}>
            {running ? '준비하는 중…' : `시연 준비 시작 (가게 ${total}곳)`}
          </Button>
        </Card>

        {/* 진행 상황 */}
        <Card className="flex h-fit flex-col gap-1 p-5">
          <h2 className="mb-2 text-t18 font-bold text-ink-strong">진행 상황</h2>
          {STEPS.map((s, i) => (
            <StepRow key={s.key} n={i + 1} step={s} st={status[s.key]} />
          ))}
        </Card>
      </div>

      {result && <Result result={result} amount={amount} notify={notify} />}
    </>
  )
}

function Group({ n, title, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-t18 font-bold text-ink-strong">
        <span className="grid size-7 place-items-center rounded-full bg-brand text-t14 text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Counter({ icon, label, value, max, onChange }) {
  const btn = 'grid size-9 place-items-center rounded-full bg-sky-50 text-brand disabled:opacity-40'
  return (
    <div className="flex flex-col items-center gap-2 rounded-[16px] bg-white px-2 py-3 ring-1 ring-sky-100">
      <span className="flex items-center gap-1 text-t15 font-bold text-ink">
        <Icon name={icon} size={18} className="text-brand" />
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} aria-label={`${label} 줄이기`}>
          <span className="text-t20 leading-none font-bold">−</span>
        </button>
        <span className="w-6 text-center text-t20 font-bold text-ink-strong" aria-live="polite">
          {value}
        </span>
        <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} 늘리기`}>
          <Icon name="plus" size={18} />
        </button>
      </div>
    </div>
  )
}

const STATE_UI = {
  wait: { box: 'bg-sky-50 text-sky-300', text: '기다리는 중' },
  run: { box: 'bg-sky-50 text-brand', text: '진행 중' },
  ok: { box: 'bg-ok-soft text-ok', text: '완료' },
  warn: { box: 'bg-warn-soft text-warn', text: '일부만 완료' },
  fail: { box: 'bg-danger-soft text-danger', text: '실패' },
}

function StepRow({ n, step, st }) {
  const ui = STATE_UI[st?.state] ?? null
  return (
    <div className="flex items-start gap-3 rounded-[14px] px-2 py-2.5">
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${ui?.box ?? 'bg-sky-50 text-sky-300'}`}>
        {st?.state === 'run' ? (
          <Spinner className="size-4" />
        ) : st?.state === 'ok' ? (
          <Icon name="check" size={18} />
        ) : st?.state === 'fail' ? (
          <Icon name="x" size={18} />
        ) : st?.state === 'warn' ? (
          <Icon name="alert" size={18} />
        ) : (
          <span className="text-t14 font-bold">{n}</span>
        )}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-t15 font-bold text-ink">
          <Icon name={step.icon} size={16} className="text-sub" />
          {step.label}
        </span>
        <span className="text-t13 text-sub">{st?.text || ui?.text || '시작 전'}</span>
      </div>
    </div>
  )
}

// 결과: 단말기 코드·비밀키, 체험 회원 계정, 로그인된 새 탭 열기
function Result({ result, amount, notify }) {
  const member = result.members.find((m) => m.password)
  const copyAll = async () => {
    const lines = [
      '[다온페이 시연 준비 결과]',
      ...result.terminals.map((t) => `단말기 ${t.placeName}: 코드 ${t.terminalCode} / 비밀키 ${t.secret}`),
      ...(member ? [`체험 회원 ${member.userId}번: ${member.email} / ${member.password}`] : []),
      ...result.grants.map((g) => `지원금 회원 ${g.userId}번: ${won(amount)} 지급`),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      notify('결과를 복사했어요.')
    } catch {
      notify('복사하지 못했어요. 화면에서 직접 확인해 주세요.')
    }
  }

  const openUser = async () => {
    if (!member) return
    try {
      const r = await userApi.login({ email: member.email, password: member.password })
      openWithHandoff('/', {
        'daonpay.accessToken': r.accessToken,
        'daonpay.user': JSON.stringify({ userId: r.userId, name: r.name, role: r.role, email: member.email }),
      })
    } catch (e) {
      notify(e.message)
    }
  }
  const openTerminal = (t) =>
    openWithHandoff('/terminal', {
      'daonpay.terminal': JSON.stringify({ code: t.terminalCode, secret: t.secret, name: t.name, placeId: t.placeId, placeName: t.placeName }),
    })

  return (
    <Card className="flex flex-col gap-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-t20 font-bold text-ink-strong">준비 결과</h2>
          <p className="text-t14 text-danger">단말기 비밀키는 지금만 볼 수 있어요. 결과를 복사해 두세요.</p>
        </div>
        <Button variant="sky" size="md" icon="copy" onClick={copyAll}>
          결과 모두 복사
        </Button>
      </div>

      {member && (
        <div className="flex flex-wrap items-center gap-4 rounded-[18px] bg-sky-50 p-4">
          <Icon name="user" size={28} className="text-brand" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-t16 font-bold text-ink-strong">체험 회원 {member.userId}번</span>
            <span className="font-mono text-t14 break-all text-ink">
              {member.email} / {member.password}
            </span>
          </div>
          <Button size="md" icon="external" onClick={openUser}>
            사용자 화면 열기
          </Button>
        </div>
      )}

      {result.terminals.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="text-t13 font-bold text-sub">
              <tr>
                <th className="px-3 py-2">가게</th>
                <th className="px-3 py-2">단말기 코드</th>
                <th className="px-3 py-2">비밀키</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100 text-t15">
              {result.terminals.map((t) => (
                <tr key={t.id}>
                  <td className="px-3 py-3 font-bold text-ink">{t.placeName}</td>
                  <td className="px-3 py-3 font-mono text-ink">{t.terminalCode}</td>
                  <td className="px-3 py-3 font-mono break-all text-ink">{t.secret}</td>
                  <td className="px-3 py-3 text-right">
                    <Button variant="sky" size="md" icon="external" onClick={() => openTerminal(t)}>
                      단말기 열기
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result.places.length > 0 && (
        <p className="text-t14 text-sub">
          사용처: {result.places.map((p) => `${p.placeName}${p.reused ? '(이미 있음)' : ''}`).join(', ')}
        </p>
      )}

      {result.problems.length > 0 && (
        <div className="rounded-[14px] bg-danger-soft px-4 py-3 text-t14 text-danger">
          <p className="font-bold">실패한 항목</p>
          <ul className="mt-1 list-disc pl-5">
            {result.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
