import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fundApi, qrApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech, useSettings } from '../../context/settings'
import { canScan } from '../../lib/scan'
import Icon from '../../components/ui/Icon'
import { BottomAction, Button, Card, NeedLogin, Screen } from '../../components/ui/kit'
import QrScanner from '../../components/QrScanner'
import { payPathFrom } from '../../lib/payLink'
import AmountPad from '../../components/AmountPad'
import QrImage from '../../components/QrImage'
import { buildUserQr, listenVerified } from '../../lib/userQr'

// QR 결제 탭 (토스처럼)
// - QR 찍기: 가게 단말기에 뜬 결제 QR을 찍으면 결제 화면으로 넘어가요.
// - 내 QR: 내 QR을 가게 단말기에 보여 주면 가게에서 찍어 확인해요. (1분 동안만 쓸 수 있어요)
export default function QrPage() {
  const { notify, senior } = useSettings()
  // 쉬운 화면: 카메라를 다루지 않아도 되는 '내 QR 보여 주기'를 먼저 열어요
  const [mode, setMode] = useState(() => (senior ? 'mine' : 'scan'))
  const navigate = useNavigate()
  useScreenSpeech(
    mode === 'scan' &&
      sentences(
        'QR 결제 화면이에요. 지금은 QR 찍기가 선택돼 있어요.',
        canScan ? '가게 화면에 뜬 결제 QR을 화면 가운데 네모 안에 맞춰 주세요.' : '이 휴대폰에서는 기본 카메라 앱으로 가게 QR을 찍어 주세요.',
        'QR을 찍으면 결제 화면으로 넘어가요.',
        '내 QR을 가게에 보여 주려면 위쪽의 내 QR 보여 주기를 눌러 주세요.',
      ),
  )
  const onResult = useCallback(
    (text) => {
      const path = payPathFrom(text)
      if (path) navigate(path)
      else notify('다온페이 결제 QR이 아니에요.')
    },
    [navigate, notify],
  )

  return (
    <Screen title="QR 결제">
      <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-white p-1 ring-1 ring-sky-100" role="tablist">
        {[
          ['scan', 'QR 찍기', 'search'],
          ['mine', '내 QR 보여 주기', 'qr'],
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
      {mode === 'scan' ? (
        <>
          <QrScanner key="scan" onResult={onResult} className="aspect-square w-full" />
          <Card className="flex flex-col gap-3 p-5">
            <p className="text-t17 font-bold text-ink-strong">이렇게 결제해요</p>
            {[
              ['store', '가게에서 결제 금액을 QR로 띄워 줘요'],
              ['search', '휴대폰으로 그 QR을 찍어요'],
              ['check', '금액을 확인하고 결제하기를 누르면 끝'],
            ].map(([icon, text], i) => (
              <div key={text} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-50 text-t15 font-bold text-brand">{i + 1}</span>
                <span className="flex-1 text-t16 text-ink">{text}</span>
                <Icon name={icon} size={20} className="text-sky-400" />
              </div>
            ))}
          </Card>
        </>
      ) : (
        <MyQr />
      )}
    </Screen>
  )
}

// 내 QR 보여 주기: ① 결제할 금액 입력 → ② 금액 + QR 보여 주기 → ③ 가게에서 확인되면 결제 완료
function MyQr() {
  const { isLoggedIn } = useAuth()
  const { senior, voiceGuide, speak } = useSettings()
  const [confirming, setConfirming] = useState(false) // 쉬운 화면: QR을 띄우기 전에 금액을 한 번 더 확인
  const queryClient = useQueryClient()
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  // ?amount=3000 으로 들어오면(가게 QR 결제 화면에서) 금액을 미리 넣어 둬요
  const [amount, setAmount] = useState(() => Math.max(0, Math.floor(Number(new URLSearchParams(window.location.search).get('amount')) || 0)))
  const [qr, setQr] = useState(null) // { qrToken, expiresAt, ttlSeconds, receivedAt, amount }
  const [paid, setPaid] = useState(null) // { amount, at, remaining }
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const balance = fund.data?.balance ?? null
  const lack = balance !== null && amount > balance

  const issue = async () => {
    if (!amount || lack || busy) return
    setConfirming(false)
    setBusy(true)
    setError(null)
    try {
      // QR을 띄울 때의 잔액을 기억해 두고, 줄어들면 가게에서 결제된 걸로 봐요.
      const before = (await fundApi.me())?.balance ?? balance ?? 0
      const res = await qrApi.issue()
      setQr({ ...res, receivedAt: Date.now(), amount, before })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  // 남은 시간
  useEffect(() => {
    if (!qr) return undefined
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [qr])

  // 가게 단말기가 이 QR을 확인하면 결제 완료 (같은 컴퓨터의 단말기 탭에서 알려 줘요)
  useEffect(() => {
    if (!qr) return undefined
    return listenVerified((m) => {
      if (m?.token !== qr.qrToken) return
      if (m.approved) setPaid({ amount: m.amount ?? qr.amount, at: new Date(), remaining: m.remainingBalance })
      else setError({ message: m.message || '가게에서 결제가 거절됐어요.' })
    })
  }, [qr])

  // 가게 단말기가 결제하면 서버에서 잔액이 줄어요 → 2초마다 잔액을 보고 결제 완료를 알아채요 (휴대폰 ↔ 단말기 다른 기기여도 돼요)
  useEffect(() => {
    if (!qr || paid) return undefined
    const stopAt = new Date(qr.expiresAt ?? qr.receivedAt + (qr.ttlSeconds ?? 60) * 1000).getTime() + 15000
    const t = setInterval(async () => {
      if (Date.now() > stopAt) return clearInterval(t)
      try {
        const f = await fundApi.me()
        if (f && f.balance < qr.before) setPaid({ amount: qr.before - f.balance, at: new Date(), remaining: f.balance })
      } catch {
        /* 다음에 다시 */
      }
    }, 2000)
    return () => clearInterval(t)
  }, [qr, paid])

  const total = qr?.ttlSeconds ?? 60
  const endAt = qr ? (qr.expiresAt ? new Date(qr.expiresAt).getTime() : qr.receivedAt + total * 1000) : 0
  const left = qr ? Math.max(0, Math.ceil((endAt - now) / 1000)) : 0
  const expired = qr && left === 0
  const payload = qr ? buildUserQr(qr.qrToken, qr.amount) : ''

  // 화면 읽어 주기: 단계마다 지금 할 일을 알려 줘요. (숫자를 누를 때마다 읽지 않게 금액 입력 단계는 처음 한 번만)
  useScreenSpeech(
    !isLoggedIn
      ? null
      : paid
        ? sentences('결제가 끝났어요.', `${won(paid.amount)} 결제했어요.`, paid.remaining != null && `남은 지원금은 ${won(paid.remaining)}이에요.`)
        : confirming && !qr
          ? `${won(amount)}이 맞나요? 맞으면 네 버튼을, 다시 넣으려면 아니요 버튼을 눌러 주세요.`
          : qr
          ? expired
            ? '시간이 지나 QR이 닫혔어요. 새 QR 버튼을 눌러 다시 만들어 주세요.'
            : `${won(qr.amount)} 결제 QR이에요. 이 화면을 가게 단말기에 보여 주세요. 1분 동안만 쓸 수 있어요. 결제가 되면 자동으로 알려 드릴게요.`
          : balance == null
            ? null
            : `내 QR 보여 주기예요. 결제할 금액을 숫자판으로 넣어 주세요. 쓸 수 있는 지원금은 ${won(balance)}이에요. 금액을 넣고 화면 아래 QR 띄우기 버튼을 눌러 주세요.`,
  )

  // 결제가 끝나면 잔액을 쓰는 모든 화면(홈·내 정보·내 지원금)의 캐시를 새로 고쳐요
  useEffect(() => {
    if (paid) queryClient.invalidateQueries({ queryKey: ['fund'] })
  }, [paid, queryClient])

  // 쉬운 화면: 읽어 주기가 꺼져 있어도 결제 결과는 소리로 꼭 알려 줘요 (켜져 있으면 위 화면 설명이 읽어요)
  useEffect(() => {
    if (!paid || !senior || voiceGuide) return
    speak(sentences('결제가 끝났어요.', `${won(paid.amount)} 결제했어요.`, paid.remaining != null && `남은 지원금은 ${won(paid.remaining)}이에요.`))
  }, [paid, senior, voiceGuide, speak])

  const reset = () => {
    setConfirming(false)
    setQr(null)
    setPaid(null)
    setError(null)
    setAmount(0)
    fund.reload()
  }

  if (!isLoggedIn)
    return (
      <NeedLogin title="로그인하면 QR로 결제할 수 있어요" desc="가게에서 내 QR을 보여 주면 지원금으로 결제돼요." reason="결제하려면 로그인이 필요해요." />
    )

  // ③ 결제 완료
  if (paid)
    return (
      <Card className="flex flex-col items-center gap-4 px-6 py-10 text-center">
        <span className="grid size-24 animate-[pop_.35s_ease-out] place-items-center rounded-full bg-brand text-white shadow-[0_12px_30px_rgba(31,99,224,0.35)]">
          <Icon name="check" size={52} strokeWidth={2.6} />
        </span>
        <p className="text-t24 font-bold text-brand">결제 완료</p>
        <p className="text-t44 leading-none font-bold tracking-tight text-ink-strong">{won(paid.amount)}</p>
        <p className="text-t15 text-sub">{paid.at.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 결제</p>
        {paid.remaining != null && (
          <div className="mt-1 flex w-full items-center justify-between rounded-[16px] bg-sky-50 px-5 py-4">
            <span className="text-t15 text-sub">남은 지원금</span>
            <span className="text-t20 font-bold text-ink-strong">{won(paid.remaining)}</span>
          </div>
        )}
        <Button onClick={reset} className="mt-2 w-full">
          확인
        </Button>
      </Card>
    )

  // ② 금액 + QR
  if (qr)
    return (
      <Card className="flex flex-col items-center gap-5 px-5 pt-6 pb-5">
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-t16 text-sub">결제할 금액</span>
          <span className="text-t40 leading-none font-bold tracking-tight text-ink-strong">{won(qr.amount)}</span>
        </div>

        <div className="relative aspect-square w-full max-w-[280px] rounded-[24px] bg-white p-3 ring-4 ring-sky-100">
          {!expired ? (
            <QrImage value={payload} label="결제용 QR 코드" className="size-full" />
          ) : (
            <div className="grid size-full place-items-center rounded-[16px] bg-sky-50 px-4 text-center text-t16 font-bold text-sub">시간이 지나 QR이 닫혔어요</div>
          )}
        </div>

        {!expired && (
          <div className="flex w-full max-w-[280px] flex-col gap-2">
            <div className="h-2 overflow-hidden rounded-full bg-sky-50">
              <div className="h-full rounded-full bg-sky-400 transition-all duration-500" style={{ width: `${(left / total) * 100}%` }} />
            </div>
            <p className="text-center text-t15 text-sub">
              가게에 보여 주세요 · <b className={left <= 10 ? 'text-point' : 'text-brand'}>{left}초</b> 남음
            </p>
          </div>
        )}
        {error && <p className="w-full rounded-[14px] bg-danger-soft px-4 py-3 text-center text-t15 text-danger">{error.message}</p>}

        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="gray" onClick={reset}>
            금액 바꾸기
          </Button>
          <Button variant={expired ? 'primary' : 'sky'} icon="refresh" loading={busy} onClick={issue}>
            새 QR
          </Button>
        </div>
        {!expired && (
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(payload)}
            className="text-t13 font-medium text-mute underline underline-offset-4 hover:text-brand"
          >
            시연용: QR 코드 글자로 복사
          </button>
        )}
      </Card>
    )

  // ① - 2 쉬운 화면: 금액 확인
  if (confirming)
    return (
      <Card className="flex flex-col items-center gap-6 px-6 py-10 text-center">
        <span className="text-t22 font-bold text-sub">이 금액이 맞나요?</span>
        <span className="text-t44 leading-none font-bold tracking-tight text-ink-strong">{won(amount)}</span>
        {error && <p className="w-full rounded-[14px] bg-danger-soft px-4 py-3 text-t16 text-danger">{error.message}</p>}
        <div className="flex w-full flex-col gap-3">
          <Button icon="check" onClick={issue} loading={busy} className="!h-18 w-full !text-t22">
            네, 맞아요
          </Button>
          <Button variant="gray" onClick={() => setConfirming(false)} className="!h-16 w-full !text-t20">
            아니요, 다시 넣을게요
          </Button>
        </div>
      </Card>
    )

  // ① 금액 입력
  return (
    <Card className="flex flex-col gap-5 p-5">
      <AmountPad
        label="결제할 금액"
        value={amount}
        onChange={setAmount}
        note={
          <span className={`text-t15 ${lack ? 'font-bold text-danger' : 'text-sub'}`}>
            {balance === null ? '잔액 확인 중…' : lack ? `잔액이 부족해요 (잔액 ${won(balance)})` : `쓸 수 있는 지원금 ${won(balance)}`}
          </span>
        }
      />
      {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error.message}</p>}
      <BottomAction>
        <Button icon="qr" onClick={senior ? () => setConfirming(true) : issue} disabled={!amount || lack} loading={busy} className="w-full">
          {amount ? `${won(amount)} QR 띄우기` : '금액을 넣어 주세요'}
        </Button>
      </BottomAction>
    </Card>
  )
}
