import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { placeApi, terminalApi } from '../../api/endpoints'
import { date, won } from '../../api/labels'
import { announceVerified, parseUserQr } from '../../lib/userQr'
import Icon from '../../components/ui/Icon'
import Logo from '../../components/ui/Logo'
import { Button, Card, Field, Input, Spinner } from '../../components/ui/kit'
import ChargePanel from './ChargePanel'

const CRED_KEY = 'daonpay.terminal'
const loadCred = () => {
  try {
    // 카메라로 QR을 찍으면 새 탭으로 열려서, 단말기 로그인은 이 기기에 기억해 둬요(localStorage)
    return JSON.parse(sessionStorage.getItem(CRED_KEY) || localStorage.getItem(CRED_KEY) || 'null')
  } catch {
    return null
  }
}
const saveCred = (c) => {
  try {
    if (c) {
      sessionStorage.setItem(CRED_KEY, JSON.stringify(c))
      localStorage.setItem(CRED_KEY, JSON.stringify(c))
    } else {
      sessionStorage.removeItem(CRED_KEY)
      localStorage.removeItem(CRED_KEY)
    }
  } catch {
    /* 저장 못 해도 이번 화면에서는 동작해요 */
  }
}

const newRequestId = () => `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const Detector = typeof window !== 'undefined' ? window.BarcodeDetector : undefined

// 사파리처럼 BarcodeDetector가 없는 브라우저용 QR 읽기 (jsQR, Apache-2.0). 필요할 때만 CDN에서 한 번 불러와요.
let jsQrPromise = null
function loadJsQr() {
  if (window.jsQR) return Promise.resolve(window.jsQR)
  jsQrPromise ??= new Promise((resolve) => {
    const el = document.createElement('script')
    el.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'
    el.async = true
    el.onload = () => resolve(window.jsQR ?? null)
    el.onerror = () => {
      jsQrPromise = null
      resolve(null)
    }
    document.head.appendChild(el)
  })
  return jsQrPromise
}

// 가게 단말기 화면: 사람 계정이 아니라 단말기 코드·비밀키로 로그인해요.
export default function TerminalPage() {
  const [cred, setCred] = useState(loadCred) // { code, secret, name, placeId, placeName }

  return (
    <div className="min-h-svh bg-gradient-to-b from-sky-50 to-[#e7f0fb]">
      <header className="mx-auto flex w-full max-w-[720px] items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="rounded-full bg-white px-2.5 py-1 text-t12 font-bold text-brand ring-1 ring-sky-100">가게 단말기</span>
        </div>
        {cred && (
          <button
            type="button"
            onClick={() => {
              saveCred(null)
              setCred(null)
            }}
            className="rounded-full px-3 py-2 text-t14 font-bold text-sub hover:bg-white hover:text-danger"
          >
            단말기 로그아웃
          </button>
        )}
      </header>
      <main className="mx-auto w-full max-w-[720px] px-5 pb-12">
        {cred ? (
          <Station cred={cred} />
        ) : (
          <TerminalLogin
            onDone={(c) => {
              saveCred(c)
              setCred(c)
            }}
          />
        )}
      </main>
    </div>
  )
}

function TerminalLogin({ onDone }) {
  const [code, setCode] = useState('')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim() || !secret.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await terminalApi.authenticate(code.trim(), secret.trim())
      let placeName = ''
      // 사용처 이름은 로그인이 필요한 API라, 안 되면 번호만 보여 줘요.
      try {
        placeName = (await placeApi.get(res.placeId))?.placeName ?? ''
      } catch {
        placeName = ''
      }
      onDone({ code: res.terminalCode, secret: secret.trim(), name: res.name, placeId: res.placeId, placeName })
    } catch (err) {
      setError(err.status === 401 || err.status === 403 || err.status === 404 ? '단말기 코드나 비밀키가 맞지 않거나, 꺼진 단말기예요.' : err.message)
      setBusy(false)
    }
  }

  return (
    <Card className="mx-auto mt-6 flex max-w-[460px] flex-col gap-6 p-7">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-16 place-items-center rounded-[20px] bg-gradient-to-br from-sky-400 to-brand text-white">
          <Icon name="qr" size={32} />
        </span>
        <h1 className="text-t24 font-bold text-ink-strong">단말기 로그인</h1>
        <p className="text-t15 text-sub">관리자가 단말기를 등록할 때 받은 코드와 비밀키를 넣어 주세요.</p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <Field label="단말기 코드">
          <Input value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="none" autoComplete="off" />
        </Field>
        <Field label="비밀키">
          <Input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" />
        </Field>
        {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
        <Button type="submit" disabled={!code.trim() || !secret.trim()} loading={busy}>
          시작하기
        </Button>
      </form>
      <Link to="/admin/terminals" className="text-center text-t14 font-bold text-sub hover:text-brand">
        코드가 없나요? 관리자 화면에서 단말기를 등록해요
      </Link>
    </Card>
  )
}

// 로그인한 단말기: 위에 가게 정보, 아래에 [결제 받기 | 손님 QR 확인]
function Station({ cred }) {
  const [params] = useSearchParams()
  // 손님 결제 QR을 카메라로 찍어서 들어오면(?qr=) 바로 '손님 QR 확인'
  const [mode, setMode] = useState(params.get('qr') ? 'check' : 'charge')
  return (
    <div className="flex flex-col gap-5">
      <Card className="flex items-center gap-4 p-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-sky-50 text-brand">
          <Icon name="store" size={26} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-t18 font-bold text-ink-strong">{cred.placeName || `가게 #${cred.placeId}`}</span>
          <span className="truncate text-t14 text-sub">
            {cred.name} · {cred.code}
          </span>
        </div>
        <span className="flex items-center gap-1.5 text-t14 font-bold text-ok">
          <span className="size-2 rounded-full bg-ok" /> 연결됨
        </span>
      </Card>
      <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-white p-1 ring-1 ring-sky-100" role="tablist">
        {[
          ['charge', '결제 받기', 'qr'],
          ['check', '손님 QR 확인', 'search'],
        ].map(([k, label, icon]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={mode === k}
            onClick={() => setMode(k)}
            className={`flex h-12 items-center justify-center gap-2 rounded-[14px] text-t16 font-bold ${mode === k ? 'bg-brand text-white' : 'text-sub hover:text-brand'}`}
          >
            <Icon name={icon} size={20} />
            {label}
          </button>
        ))}
      </div>
      {mode === 'charge' ? <ChargePanel cred={cred} /> : <Scanner cred={cred} />}
    </div>
  )
}

// 손님 QR 확인 = 결제: QR에 담긴 금액(없으면 직접 넣은 금액)만큼 손님 지원금에서 빠져요.
function Scanner({ cred }) {
  const [token, setToken] = useState('')
  const [typed, setTyped] = useState('') // QR에 금액이 없을 때 직접 넣는 금액
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // QrVerifyResponse | { error }
  const [history, setHistory] = useState([])
  const [camera, setCamera] = useState(false)
  const [camError, setCamError] = useState('')
  const video = useRef(null)
  const stream = useRef(null)
  const timer = useRef(null)

  const [params, setParams] = useSearchParams()
  const linked = useRef(params.get('qr')) // 카메라로 찍어서 들어온 QR (한 번만 처리)

  const verify = async (raw) => {
    const parsed = parseUserQr(raw)
    const qr = parsed.token
    const amount = parsed.amount ?? (Number(typed) || 0)
    if (!qr || busy) return
    if (!amount) {
      setToken(raw)
      setResult({ error: '이 QR에는 금액이 없어요. 받을 금액을 넣고 다시 확인을 눌러 주세요.' })
      return
    }
    setBusy(true)
    setResult(null)
    try {
      const r = await terminalApi.verify(cred, newRequestId(), qr, amount)
      const res = { ...r, amount: r.purchaseAmount ?? amount }
      setResult(res)
      setHistory((h) => [res, ...h].slice(0, 8))
      announceVerified({ token: qr, approved: res.approved, message: res.message, amount: res.amount, remainingBalance: res.remainingBalance })
      setToken('')
      setTyped('')
    } catch (err) {
      setResult({ error: err.status === 401 || err.status === 403 ? '단말기 인증이 풀렸어요. 단말기 로그아웃 후 다시 로그인해 주세요.' : err.message })
    } finally {
      setBusy(false)
    }
  }

  // 아이패드·휴대폰 기본 카메라로 손님 QR을 찍으면 이 화면이 ?qr=…로 열려요 → 바로 결제해요
  useEffect(() => {
    const q = linked.current
    if (!q) return undefined
    const t = setTimeout(() => {
      linked.current = null
      setParams(
        (p) => {
          const next = new URLSearchParams(p)
          next.delete('qr')
          return next
        },
        { replace: true },
      )
      verify(q)
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stopCamera = () => {
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setCamera(false)
  }

  const startCamera = async () => {
    setCamError('')
    // QR 읽는 방법: 크롬은 브라우저에 있는 BarcodeDetector, 아이패드·아이폰 사파리처럼 없으면 jsQR을 그때 불러와요
    let read = null
    if (Detector) {
      const det = new Detector({ formats: ['qr_code'] })
      read = async (v) => (await det.detect(v))[0]?.rawValue
    } else {
      const jsQR = await loadJsQr()
      if (!jsQR) {
        setCamError('QR 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하거나, 기본 카메라 앱으로 손님 QR을 찍어 주세요.')
        return
      }
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      read = async (v) => {
        const w = v.videoWidth
        const h = v.videoHeight
        if (!w || !h) return null
        const scale = Math.min(1, 640 / Math.max(w, h)) // 크면 줄여서 빠르게
        canvas.width = Math.round(w * scale)
        canvas.height = Math.round(h * scale)
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
        return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data
      }
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      stream.current = s
      setCamera(true)
      requestAnimationFrame(() => {
        if (!video.current) return
        video.current.srcObject = s
        video.current.setAttribute('playsinline', '') // 아이폰·아이패드에서 전체 화면으로 안 바뀌게
        video.current.play()
        timer.current = setInterval(async () => {
          try {
            const text = await read(video.current)
            if (text) {
              stopCamera()
              verify(text)
            }
          } catch {
            /* 다음 장면에서 다시 시도 */
          }
        }, 300)
      })
    } catch {
      setCamError('카메라를 켤 수 없어요. 브라우저에서 카메라 권한을 허용해 주세요.')
    }
  }

  // 화면을 떠나면 카메라 끄기
  useEffect(() => () => {
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
  }, [])

  const ok = result && !result.error && result.approved

  return (
    <div className="flex flex-col gap-5">

      {/* 판정 결과 */}
      <Card
        className={`flex min-h-[220px] flex-col items-center justify-center gap-3 p-8 text-center transition-colors ${
          !result ? '' : ok ? 'bg-ok-soft' : 'bg-danger-soft'
        }`}
        aria-live="polite"
      >
        {busy ? (
          <>
            <Spinner className="size-10 text-brand" />
            <p className="text-t18 font-bold text-ink">확인하는 중…</p>
          </>
        ) : !result ? (
          <>
            <Icon name="qr" size={56} className="text-sky-400" />
            <p className="text-t22 font-bold text-ink-strong">손님 QR을 확인해 주세요</p>
            <p className="text-t15 text-sub">손님 QR에 담긴 금액만큼 손님 지원금에서 결제돼요.</p>
          </>
        ) : result.error ? (
          <>
            <Icon name="alert" size={56} className="text-danger" />
            <p className="text-t22 font-bold text-danger">확인하지 못했어요</p>
            <p className="text-t15 text-ink">{result.error}</p>
          </>
        ) : (
          <>
            <span className={`grid size-20 place-items-center rounded-full text-white ${ok ? 'bg-ok' : 'bg-danger'}`}>
              <Icon name={ok ? 'check' : 'x'} size={44} strokeWidth={2.6} />
            </span>
            <p className={`text-t32 font-bold ${ok ? 'text-ok' : 'text-danger'}`}>{ok ? '결제 완료' : '결제 불가'}</p>
            {result.amount ? <p className="text-t40 leading-none font-bold text-ink-strong">{won(result.amount)}</p> : null}
            {!ok && <p className="text-t18 font-bold text-ink">{result.message}</p>}
          </>
        )}
      </Card>

      {/* 카메라 */}
      {camera ? (
        <Card className="flex flex-col gap-3 overflow-hidden p-3">
          <video ref={video} muted playsInline className="aspect-video w-full rounded-[16px] bg-ink-strong object-cover" />
          <Button variant="gray" onClick={stopCamera}>
            카메라 끄기
          </Button>
        </Card>
      ) : (
        <Button icon="qr" onClick={startCamera} className="w-full">
          카메라로 QR 찍기
        </Button>
      )}
      {camError && <p className="rounded-[14px] bg-point-soft px-4 py-3 text-t15 text-point">{camError}</p>}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          verify(token)
        }}
      >
        <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="QR 코드 붙여 넣기" aria-label="QR 코드" autoComplete="off" />
        {token && !parseUserQr(token).amount && (
          <Input
            value={typed ? Number(typed).toLocaleString('ko-KR') : ''}
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="받을 금액(원)"
            aria-label="받을 금액"
            inputMode="numeric"
            className="w-40 shrink-0"
          />
        )}
        <Button type="submit" className="shrink-0" disabled={!token.trim()} loading={busy}>
          확인
        </Button>
      </form>

      {history.length > 0 && (
        <Card className="flex flex-col p-5">
          <h2 className="mb-2 text-t16 font-bold text-ink-strong">최근 확인</h2>
          <ul className="divide-y divide-sky-100">
            {history.map((h) => (
              <li key={h.requestId} className="flex items-center gap-3 py-2.5">
                <span className={`size-2.5 rounded-full ${h.approved ? 'bg-ok' : 'bg-danger'}`} />
                <span className={`flex-1 text-t15 font-bold ${h.approved ? 'text-ok' : 'text-danger'}`}>
                  {h.approved ? '결제 완료' : h.message}
                  {h.amount ? ` · ${won(h.amount)}` : ''}
                </span>
                <span className="text-t13 text-sub">{date(h.verifiedAt, { time: true })}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
