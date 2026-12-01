import { useState } from 'react'
import { adminApi } from '../../api/endpoints'
import { disasterType, won } from '../../api/labels'
import { saveGrantInfo } from '../../lib/grantInfo'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Choice, Field, Input, inputCls } from '../../components/ui/kit'
import { AdminTitle } from './adminUi'

const QUICK = [100000, 300000, 500000, 1000000]
const DISASTERS = ['FLOOD', 'TYPHOON', 'EARTHQUAKE', 'FIRE', 'HEAVY_SNOW', 'HEAT_WAVE', 'LANDSLIDE', 'ETC']
const NAMES = ['재난 긴급생활지원금', '침수 피해 복구지원금', '산불 피해 생활안정지원금', '한파 난방비 지원금']
const EMPTY_INFO = { programName: '', disasterType: '', organization: '', expiresAt: '', memo: '' }

// 지원금 지급: 회원번호 + 금액
// (서버에 사용자 목록 API가 없어서 회원번호를 직접 넣어요. 사용자 앱 '내 정보'에 회원번호가 보여요.)
export default function AdminFunds() {
  const { notify } = useSettings()
  const [userId, setUserId] = useState('')
  const [amount, setAmount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [log, setLog] = useState([])
  const [info, setInfo] = useState(EMPTY_INFO)
  const set = (k) => (v) => setInfo((i) => ({ ...i, [k]: v }))

  const ready = Number(userId) > 0 && amount > 0

  const submit = async (e) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await adminApi.grant(Number(userId), amount)
      // 어떤 지원금인지 (서버가 저장하기 전까지 이 브라우저에 남겨요)
      const detail = Object.fromEntries(Object.entries(info).filter(([, v]) => v))
      saveGrantInfo(Number(userId), { amount, ...detail })
      setLog((l) => [{ ...res, amount, at: new Date(), programName: info.programName }, ...l].slice(0, 10))
      notify(`회원 ${userId}번에게 ${won(amount)}을 지급했어요.`)
      setAmount(0)
    } catch (err) {
      setError(err.status === 404 ? '그런 회원번호가 없어요.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <AdminTitle title="지원금 지급" desc="회원에게 재난지원금을 지급해요. 지급하면 사용자 앱 잔액에 바로 보여요." />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="flex flex-col gap-5 p-6">
          <form onSubmit={submit} className="flex flex-col gap-5">
            <Field label="회원번호" hint="사용자 앱 → 내 정보에서 이름 아래 '회원번호'를 확인해요.">
              <Input value={userId} onChange={(e) => setUserId(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="예: 3" />
            </Field>
            <Field label="지급할 금액">
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline gap-2 rounded-[16px] bg-sky-50 px-5 py-4">
                  <input
                    value={amount ? amount.toLocaleString('ko-KR') : ''}
                    onChange={(e) => setAmount(Math.min(100_000_000, Number(e.target.value.replace(/\D/g, '')) || 0))}
                    inputMode="numeric"
                    placeholder="0"
                    aria-label="지급할 금액"
                    className="w-full bg-transparent text-right text-t32 font-bold text-ink-strong placeholder:text-sky-200 focus:outline-none"
                  />
                  <span className="text-t20 font-bold text-sub">원</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {QUICK.map((q) => (
                    <Button key={q} type="button" variant="sky" size="md" onClick={() => setAmount((a) => a + q)}>
                      +{q / 10000}만
                    </Button>
                  ))}
                </div>
              </div>
            </Field>
            <div className="flex flex-col gap-4 rounded-[18px] border border-sky-100 p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-t16 font-bold text-ink-strong">어떤 지원금인가요? (선택)</span>
                <span className="text-t14 text-sub">적어 두면 사용자 앱의 '내 지원금' 화면에 보여요.</span>
              </div>
              <Field label="지원금 이름">
                <Input value={info.programName} onChange={(e) => set('programName')(e.target.value)} placeholder="예: 재난 긴급생활지원금" maxLength={40} />
              </Field>
              <div className="flex flex-wrap gap-2">
                {NAMES.map((n) => (
                  <button key={n} type="button" onClick={() => set('programName')(n)} className="rounded-full bg-sky-50 px-3 py-1.5 text-t14 font-bold text-brand">
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-t15 font-bold text-ink">재난 종류</span>
                <div className="grid grid-cols-4 gap-2">
                  {DISASTERS.map((d) => (
                    <Choice key={d} on={info.disasterType === d} icon={disasterType(d).icon} onClick={() => set('disasterType')(info.disasterType === d ? '' : d)} className="!px-2 !text-t14">
                      {disasterType(d).label}
                    </Choice>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="지급 기관">
                  <Input value={info.organization} onChange={(e) => set('organization')(e.target.value)} placeholder="예: 대구광역시 달성군" maxLength={30} />
                </Field>
                <Field label="사용 기한">
                  <Input type="date" value={info.expiresAt} onChange={(e) => set('expiresAt')(e.target.value)} />
                </Field>
              </div>
              <Field label="사용자에게 보여 줄 안내">
                <textarea
                  value={info.memo}
                  onChange={(e) => set('memo')(e.target.value)}
                  rows={3}
                  maxLength={200}
                  placeholder="예: 집중호우 피해 가구에 드리는 지원금이에요. 식료품·생필품·약 구매에 쓸 수 있어요."
                  className={`${inputCls} h-auto py-3 leading-relaxed`}
                />
              </Field>
            </div>
            {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
            <Button type="submit" icon="gift" disabled={!ready} loading={busy}>
              {ready ? `회원 ${userId}번에게 ${won(amount)} 지급` : '지급하기'}
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col gap-3 self-start p-6">
          <h2 className="text-t18 font-bold text-ink-strong">이번에 지급한 내역</h2>
          {log.length === 0 ? (
            <p className="text-t15 text-sub">아직 없어요.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-sky-100">
              {log.map((x, i) => (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span className="grid size-9 place-items-center rounded-full bg-ok-soft text-ok">
                    <Icon name="check" size={18} />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-t15 font-bold text-ink">
                      회원 {x.userId}번 +{won(x.amount)}
                    </span>
                    {x.programName && <span className="truncate text-t13 text-brand">{x.programName}</span>}
                    <span className="text-t13 text-sub">
                      잔액 {won(x.balance)} · 누적 {won(x.totalGranted)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
