import { useEffect, useState } from 'react'
import { paymentApi } from '../../api/endpoints'
import { won } from '../../api/labels'
import AmountPad from '../../components/AmountPad'
import QrImage from '../../components/QrImage'
import Icon from '../../components/ui/Icon'
import { Button, Card } from '../../components/ui/kit'
import { localPayLink, serverPayLink } from '../../lib/payLink'

const LOCAL_TTL = 180 // 임시 QR은 3분

const newRequestId = () => `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

// 결제 받기 (토스식): 금액을 넣고 QR을 띄우면, 손님이 휴대폰으로 찍어서 결제해요.
export default function ChargePanel({ cred }) {
  const [amount, setAmount] = useState(0)
  const [req, setReq] = useState(null) // { link, amount, code?, local, expiresAt }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState(null) // PENDING | PAID | CANCELED | EXPIRED
  const [now, setNow] = useState(() => Date.now())


  const makeQr = async () => {
    if (!amount || busy) return
    setBusy(true)
    setError('')
    setStatus(null)
    try {
      const r = await paymentApi.createRequest(cred, amount)
      setReq({ link: serverPayLink(r.requestCode), amount: r.amount ?? amount, code: r.requestCode, local: false, expiresAt: r.expiresAt })
      setStatus(r.status ?? 'PENDING')
    } catch (e) {
      // 서버에 결제 기능이 없으면: 없는 주소라 404/405, 또는 보안 설정 때문에 401(AUTH_001)이 와요.
      // (단말기 인증 실패는 TERMINAL_로 시작하는 코드라 구분돼요)
      const notReady = [404, 405, 501].includes(e.status) || (e.status === 401 && !String(e.code).startsWith('TERMINAL'))
      if (notReady) {
        // 서버에 결제 기능이 아직 없어요 → 사용처·금액만 담은 임시 QR
        const link = localPayLink({ placeId: cred.placeId, amount, terminalCode: cred.code, requestId: newRequestId() })
        setReq({ link, amount, local: true, expiresAt: new Date(Date.now() + LOCAL_TTL * 1000).toISOString() })
        setStatus('PENDING')
      } else {
        setError(e.message)
      }
    } finally {
      setBusy(false)
    }
  }

  // 남은 시간
  useEffect(() => {
    if (!req) return undefined
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [req])

  // 손님이 결제했는지 2초마다 확인 (서버 결제 요청일 때만)
  useEffect(() => {
    if (!req || req.local || status !== 'PENDING') return undefined
    const t = setInterval(async () => {
      try {
        const r = await paymentApi.requestStatus(cred, req.code)
        if (r?.status && r.status !== 'PENDING') setStatus(r.status)
      } catch {
        /* 다음에 다시 */
      }
    }, 2000)
    return () => clearInterval(t)
  }, [req, status, cred])

  const left = req?.expiresAt ? Math.max(0, Math.ceil((new Date(req.expiresAt).getTime() - now) / 1000)) : 0
  const expired = req && status === 'PENDING' && left === 0

  const reset = async () => {
    if (req && !req.local && status === 'PENDING') paymentApi.cancelRequest(cred, req.code).catch(() => {})
    setReq(null)
    setStatus(null)
    setAmount(0)
  }

  // ── 결제 완료 ──
  if (req && status === 'PAID')
    return (
      <Card className="flex flex-col items-center gap-4 bg-ok-soft p-10 text-center">
        <span className="grid size-24 place-items-center rounded-full bg-ok text-white">
          <Icon name="check" size={52} strokeWidth={2.6} />
        </span>
        <p className="text-t32 font-bold text-ok">결제 완료</p>
        <p className="text-t40 leading-none font-bold text-ink-strong">{won(req.amount)}</p>
        <Button onClick={reset} className="mt-2 w-full max-w-[320px]">
          다음 손님 받기
        </Button>
      </Card>
    )

  // ── QR 띄운 상태 ──
  if (req)
    return (
      <Card className="flex flex-col items-center gap-5 p-7 text-center">
        <div className="flex flex-col items-center gap-1">
          <span className="text-t16 text-sub">받을 금액</span>
          <span className="text-t40 leading-none font-bold tracking-tight text-ink-strong">{won(req.amount)}</span>
        </div>
        <div className={`relative aspect-square w-full max-w-[320px] rounded-[24px] bg-white p-3 ring-4 ${expired || status === 'CANCELED' ? 'ring-line' : 'ring-sky-200'}`}>
          {expired || status === 'CANCELED' || status === 'EXPIRED' ? (
            <div className="grid size-full place-items-center rounded-[16px] bg-sky-50 text-t18 font-bold text-sub">QR이 닫혔어요</div>
          ) : (
            <QrImage value={req.link} label="결제 QR" className="size-full" />
          )}
        </div>
        {!expired && status === 'PENDING' && (
          <p className="flex items-center gap-2 text-t17 font-bold text-brand">
            <span className="size-2.5 animate-pulse rounded-full bg-brand" />
            손님이 휴대폰으로 찍기를 기다리는 중 · {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </p>
        )}
        {!expired && status === 'PENDING' && (
          <a href={req.link} target="_blank" rel="noreferrer" className="text-t13 font-medium text-mute underline underline-offset-4 hover:text-brand">
            시연용: 손님 결제 화면을 새 탭으로 열기
          </a>
        )}
        {/^(localhost|127\.)/.test(window.location.hostname) && (
          <p className="rounded-[14px] bg-sky-50 px-4 py-3 text-t14 text-sub">
            지금 주소가 localhost라 휴대폰에서는 열리지 않아요. 휴대폰으로 찍으려면 <b>npm run dev:phone</b>으로 켜고, 터미널에 나오는 Network 주소로 이 화면을 열어 주세요.
          </p>
        )}
        {req.local && (
          <p className="rounded-[14px] bg-point-soft px-4 py-3 text-t14 text-point">
            서버에 결제 기능이 아직 없어서 임시 QR이에요. 손님 화면은 결제 직전까지 보이고, 결제 완료 확인은 되지 않아요.
          </p>
        )}
        <div className="grid w-full max-w-[420px] grid-cols-2 gap-2">
          <Button variant="gray" onClick={reset}>
            {expired ? '닫기' : '취소'}
          </Button>
          <Button variant="sky" icon="refresh" onClick={makeQr} loading={busy}>
            새 QR
          </Button>
        </div>
      </Card>
    )

  // ── 금액 입력 ──
  return (
    <Card className="flex flex-col gap-5 p-6">
      <AmountPad value={amount} onChange={setAmount} />
      {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
      <Button icon="qr" onClick={makeQr} disabled={!amount} loading={busy}>
        {amount ? `${won(amount)} 결제 QR 띄우기` : '금액을 넣어 주세요'}
      </Button>
    </Card>
  )
}
