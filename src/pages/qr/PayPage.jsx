import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fundApi, paymentApi, placeApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date, placeCategory, won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { BottomAction, Button, Card, ErrorBox, IconBox, InfoRows, NeedLogin, Screen, Sheet, Skeleton } from '../../components/ui/kit'

// 가게 QR을 찍으면 열리는 결제 화면 (토스처럼: 어디에 · 얼마 · 결제하기 한 번)
// - /pay/:code            서버 결제 요청 (백엔드 준비되면)
// - /pay?place=&amount=   임시 QR (서버 결제 기능 준비 전) → 결제 직전까지만
export default function PayPage() {
  const { code } = useParams()
  const [q] = useSearchParams()
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()
  const local = !code
  const placeId = q.get('place')
  const localAmount = Number(q.get('amount')) || 0

  const reqInfo = useApi(qk.paymentRequest(code), () => paymentApi.getRequest(code), { enabled: isLoggedIn && !local })
  const place = useApi(qk.place(placeId), () => placeApi.get(placeId), { enabled: isLoggedIn && local && !!placeId })
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)
  const [notReady, setNotReady] = useState(false)

  const sp = local ? place.data && { name: place.data.placeName, amount: localAmount } : reqInfo.data && { name: reqInfo.data.placeName, amount: reqInfo.data.amount }
  const bal = fund.data?.balance
  useScreenSpeech(
    !isLoggedIn
      ? '결제 화면이에요. 결제하려면 로그인이 필요해요. 로그인하기 버튼을 눌러 주세요.'
      : done
        ? sentences('결제가 끝났어요.', `${done.placeName ?? sp?.name ?? '가게'}에서 ${won(done.amount ?? sp?.amount)} 결제했어요.`, done.balanceAfter != null && `남은 지원금은 ${won(done.balanceAfter)}이에요.`, '확인 버튼을 누르면 홈으로 가요.')
        : sp && bal != null
          ? sentences(
              `${sp.name ?? '가게'}에서 ${won(sp.amount)} 결제할게요.`,
              `내 재난지원금 잔액은 ${won(bal)}이에요.`,
              bal < sp.amount ? '잔액이 부족해서 결제할 수 없어요.' : `결제하면 ${won(bal - sp.amount)}이 남아요. 화면 아래 결제하기 버튼을 눌러 주세요.`,
            )
          : null,
  )

  if (!isLoggedIn)
    return (
      <Screen back title="결제">
        <NeedLogin title="로그인하면 바로 결제할 수 있어요" desc="로그인이 끝나면 이 결제 화면으로 돌아와요." reason="결제하려면 로그인이 필요해요." />
      </Screen>
    )

  const src = local ? place : reqInfo
  if (src.loading && !src.data)
    return (
      <Screen back title="결제">
        <Skeleton rows={3} />
      </Screen>
    )
  if (src.error || (local && (!placeId || !localAmount)))
    return (
      <Screen back title="결제">
        <ErrorBox error={src.error ?? { message: '결제 QR 정보가 올바르지 않아요. 가게에 QR을 다시 띄워 달라고 해 주세요.' }} onRetry={src.error ? src.reload : undefined} />
      </Screen>
    )

  const info = local
    ? { amount: localAmount, placeName: place.data?.placeName, category: place.data?.category, status: 'PENDING', usable: place.data?.isActive !== false }
    : { ...reqInfo.data, usable: true }
  const c = placeCategory(info.category)
  const balance = fund.data?.balance ?? null
  const lack = balance !== null && balance < info.amount
  const closed = info.status && info.status !== 'PENDING'

  const pay = async () => {
    if (local) {
      setNotReady(true)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const r = await paymentApi.pay(code)
      setDone(r)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  // ── 결제 완료 ──
  if (done)
    return (
      <Screen>
        <div className="flex flex-col items-center gap-3 pt-10 pb-2 text-center">
          <span className="grid size-24 animate-[pop_.35s_ease-out] place-items-center rounded-full bg-brand text-white shadow-[0_12px_30px_rgba(31,99,224,0.35)]">
            <Icon name="check" size={52} strokeWidth={2.6} />
          </span>
          <p className="mt-2 text-t18 text-sub">{done.placeName ?? info.placeName}</p>
          <h1 className="text-t40 leading-none font-bold tracking-tight text-ink-strong">{won(done.amount ?? info.amount)}</h1>
          <p className="text-t20 font-bold text-brand">결제했어요</p>
        </div>
        <Card className="px-5 py-1">
          <InfoRows
            rows={[
              ['남은 지원금', done.balanceAfter != null ? won(done.balanceAfter) : ''],
              ['결제 시간', date(done.paidAt, { time: true })],
              ['결제 번호', done.paymentId],
            ]}
          />
        </Card>
        <BottomAction>
          <Button className="w-full" onClick={() => navigate('/', { replace: true })}>
            확인
          </Button>
        </BottomAction>
      </Screen>
    )

  // ── 결제 확인 ──
  return (
    <Screen back title="결제">
      <div className="flex flex-col items-center gap-3 pt-4 pb-2 text-center">
        <IconBox name={c.icon} tone={c.tone === 'point' ? 'point' : 'brand'} size="lg" />
        <p className="text-t18 text-sub">
          <b className="text-ink-strong">{info.placeName ?? '가게'}</b>에
        </p>
        <p className="text-t44 leading-none font-bold tracking-tight text-ink-strong">{won(info.amount)}</p>
        <p className="text-t18 text-sub">결제할게요</p>
      </div>

      <Card className="flex flex-col gap-3 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[14px] bg-gradient-to-br from-sky-400 to-brand text-white">
            <Icon name="wallet" size={22} />
          </span>
          <div className="flex flex-1 flex-col">
            <span className="text-t16 font-bold text-ink">다온페이 재난지원금</span>
            <span className="text-t14 text-sub">잔액 {balance === null ? '확인 중…' : won(balance)}</span>
          </div>
          <Icon name="check" size={22} className="text-brand" />
        </div>
        {balance !== null && (
          <div className={`flex items-center justify-between rounded-[14px] px-4 py-3 ${lack ? 'bg-danger-soft' : 'bg-sky-50'}`}>
            <span className="text-t15 text-sub">결제 후 남는 돈</span>
            <span className={`text-t17 font-bold ${lack ? 'text-danger' : 'text-ink-strong'}`}>{lack ? '잔액이 부족해요' : won(balance - info.amount)}</span>
          </div>
        )}
      </Card>

      {error && (
        <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
          {error.message}
        </p>
      )}

      <BottomAction>
        <Button className="w-full" onClick={pay} loading={busy} disabled={lack || closed || !info.usable}>
          {closed ? '이미 끝난 결제예요' : !info.usable ? '지금은 쓸 수 없는 가게예요' : lack ? '잔액이 부족해요' : `${won(info.amount)} 결제하기`}
        </Button>
      </BottomAction>

      {notReady && (
        <Sheet title="결제 기능 준비 중" onClose={() => setNotReady(false)}>
          <div className="flex flex-col gap-4 pb-2">
            <p className="text-t16 text-ink">
              가게 QR을 찍어서 내는 방식은 서버에 아직 없어요.
            </p>
            <p className="rounded-[14px] bg-sky-50 px-4 py-3 text-t15 leading-relaxed text-ink">
              대신 <b>내 결제 QR</b>을 가게 단말기에 보여 주면 지금 바로 {won(info.amount)}이 결제돼요.
            </p>
            {/* 서버에 있는 결제: 손님 QR(POST /qr) → 가게 단말기가 확인(POST /qr/verify)하면 잔액에서 빠져요 */}
            <Button to={`/qr?amount=${info.amount}`} icon="qr">
              {won(info.amount)} 결제 QR 보여 주기
            </Button>
            <Button variant="gray" onClick={() => setNotReady(false)}>
              닫기
            </Button>
          </div>
        </Sheet>
      )}
    </Screen>
  )
}
