import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, placeApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { TERMINAL_STATUS, date, placeCategory } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Field, Input, Spinner } from '../../components/ui/kit'
import { AdminTitle, Table } from './adminUi'
import { selectCls } from './styles'

// 가게 단말기: 사용처마다 결제 단말기를 등록하고 켜고 꺼요.
// 등록하면 단말기 코드와 비밀키가 나오는데, 비밀키는 이때 한 번만 보여 줘요.
export default function AdminTerminals() {
  const { notify } = useSettings()
  const list = useApi(qk.terminals, () => adminApi.terminals())
  const places = useApi(qk.places({ page: 0, size: 100 }), () => placeApi.list({ page: 0, size: 100 }))
  const placeName = Object.fromEntries((places.data?.content ?? []).map((p) => [p.placeId, p.placeName]))
  const payable = (places.data?.content ?? []).filter((p) => p.category !== 'SHELTER')

  const [name, setName] = useState('')
  const [placeId, setPlaceId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [made, setMade] = useState(null)

  const register = async (e) => {
    e.preventDefault()
    if (!name.trim() || !placeId || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await adminApi.registerTerminal(name.trim(), Number(placeId))
      setMade(res)
      setName('')
      list.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text)
      notify(`${what}을(를) 복사했어요.`)
    } catch {
      notify('복사하지 못했어요. 직접 선택해서 복사해 주세요.')
    }
  }

  const setStatus = async (t, status) => {
    try {
      await adminApi.setTerminalStatus(t.id, status)
      notify(`${t.name}: ${TERMINAL_STATUS[status].label}`)
      list.reload()
    } catch (err) {
      notify(err.message)
    }
  }

  return (
    <>
      <AdminTitle
        title="가게 단말기"
        desc="사용처에 결제 단말기를 등록해요. 가게에서는 단말기 화면으로 손님 QR을 확인해요."
        right={
          <Button to="/terminal" variant="sky" icon="qr">
            단말기 화면 열기
          </Button>
        }
      />

      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-t18 font-bold text-ink-strong">새 단말기 등록</h2>
        <form onSubmit={register} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="사용처">
            <select value={placeId} onChange={(e) => setPlaceId(e.target.value)} className={`${selectCls} h-14 w-full`}>
              <option value="">{places.loading ? '불러오는 중…' : '사용처를 골라 주세요'}</option>
              {payable.map((p) => (
                <option key={p.placeId} value={p.placeId}>
                  {p.placeName} ({placeCategory(p.category).label})
                </option>
              ))}
            </select>
          </Field>
          <Field label="단말기 이름">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 계산대 1번" maxLength={50} />
          </Field>
          <Button type="submit" icon="plus" loading={busy} disabled={!name.trim() || !placeId}>
            등록
          </Button>
        </form>
        {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}

        {made && (
          <div className="flex flex-col gap-3 rounded-[18px] bg-sky-50 p-5 ring-2 ring-sky-200">
            <p className="flex items-center gap-2 text-t16 font-bold text-ink-strong">
              <Icon name="check" size={20} className="text-ok" /> {made.name} 등록 완료
            </p>
            <p className="text-t14 text-point">비밀키는 지금 한 번만 보여요. 꼭 복사해 두세요.</p>
            {[
              ['단말기 코드', made.terminalCode],
              ['비밀키', made.secret],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center gap-3 rounded-[12px] bg-white px-4 py-3">
                <span className="w-20 shrink-0 text-t14 text-sub">{k}</span>
                <code className="min-w-0 flex-1 truncate font-mono text-t15 text-ink">{v}</code>
                <button type="button" onClick={() => copy(v, k)} className="shrink-0 rounded-full px-3 py-1.5 text-t14 font-bold text-brand hover:bg-sky-50">
                  복사
                </button>
              </div>
            ))}
            <Link to="/terminal" className="self-start text-t15 font-bold text-brand hover:underline">
              단말기 화면에서 이 코드로 로그인하기 →
            </Link>
          </div>
        )}
      </Card>

      {list.loading && !list.data ? (
        <Card className="grid place-items-center p-10 text-brand">
          <Spinner />
        </Card>
      ) : list.error ? (
        <Card className="p-6 text-t15 text-danger">{list.error.message}</Card>
      ) : (
        <Table
          head={['이름', '단말기 코드', '사용처', '상태', '마지막 접속']}
          empty={!list.data?.length ? <p className="px-6 py-10 text-center text-t15 text-sub">등록된 단말기가 없어요.</p> : null}
        >
          {(list.data ?? []).map((t) => (
            <tr key={t.id} className="hover:bg-sky-50/40">
              <td className="px-4 py-3 font-bold text-ink-strong">{t.name}</td>
              <td className="px-4 py-3">
                <button type="button" onClick={() => copy(t.terminalCode, '단말기 코드')} className="font-mono text-t14 text-ink hover:text-brand" title="복사">
                  {t.terminalCode}
                </button>
              </td>
              <td className="px-4 py-3">{placeName[t.placeId] ?? `#${t.placeId}`}</td>
              <td className="px-4 py-3">
                <select value={t.status} onChange={(e) => setStatus(t, e.target.value)} className={selectCls} aria-label="단말기 상태">
                  {Object.entries(TERMINAL_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sub">{t.lastSeenAt ? date(t.lastSeenAt, { time: true }) : '-'}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  )
}
