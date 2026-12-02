import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { adminApi, placeApi } from '../../api/endpoints'
import { useApi, usePaged } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { PLACE_CATEGORIES, PLACE_STATUS, REGIONS, date, placeCategory, shortRegion } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Async, Button, Card, Field, IconBox, Input, MoreButton, Sheet, Spinner, Status } from '../../components/ui/kit'
import { AdminTitle, Table } from './adminUi'
import { boxCls, selectCls } from './styles'

const STATUS_KEYS = ['OPEN', 'SUSPENDED', 'CLOSED']

// 운영 상태 바꾸기 (표 안에서도, 상세에서도 써요)
function StatusSelect({ place, onChanged }) {
  const { notify } = useSettings()
  const [busy, setBusy] = useState(false)
  const change = async (status) => {
    if (status === place.status) return
    setBusy(true)
    try {
      const res = await adminApi.setPlaceStatus(place.placeId, status)
      notify(`${place.placeName}: ${PLACE_STATUS[status].label}(으)로 바꿨어요.`)
      onChanged?.(res)
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex items-center gap-2">
      <select value={place.status} onChange={(e) => change(e.target.value)} disabled={busy} className={selectCls} aria-label="운영 상태">
        {STATUS_KEYS.map((k) => (
          <option key={k} value={k}>
            {PLACE_STATUS[k].label}
          </option>
        ))}
      </select>
      {busy && <Spinner className="size-4 text-brand" />}
    </div>
  )
}

export function AdminPlaces() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const status = params.get('status') ?? ''
  const region = params.get('region') ?? ''
  const [text, setText] = useState('')
  const [keyword, setKeyword] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setKeyword(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])

  const set = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const list = usePaged(qk.places({ category, status, region, keyword }), (page) =>
      placeApi.list({
        category: category || undefined,
        status: status || undefined,
        region: region || undefined,
        keyword: keyword || undefined,
        page,
        size: 20,
      }),
  )

  return (
    <>
      <AdminTitle
        title="사용처 관리"
        desc="지원금을 쓸 수 있는 가게·약국과 대피소를 등록하고 운영 상태를 바꿔요."
        right={
          <div className="flex gap-2">
            <Button to="/admin/import" variant="sky" icon="pin">
              실제 장소 가져오기
            </Button>
            <Button icon="plus" onClick={() => setCreating(true)}>
              직접 등록
            </Button>
          </div>
        }
      />

      <Card className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="이름으로 찾기"
            aria-label="이름으로 찾기"
            className={`${boxCls} w-full pr-3 pl-10`}
          />
        </div>
        <select value={category} onChange={(e) => set('category', e.target.value)} className={selectCls} aria-label="종류">
          <option value="">모든 종류</option>
          {Object.entries(PLACE_CATEGORIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => set('status', e.target.value)} className={selectCls} aria-label="운영 상태">
          <option value="">모든 상태</option>
          {STATUS_KEYS.map((k) => (
            <option key={k} value={k}>
              {PLACE_STATUS[k].label}
            </option>
          ))}
        </select>
        <select value={region} onChange={(e) => set('region', e.target.value)} className={selectCls} aria-label="지역">
          <option value="">모든 지역</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {shortRegion(r)}
            </option>
          ))}
        </select>
      </Card>

      {list.error ? (
        <Card className="p-6 text-t15 text-danger">{list.error.message}</Card>
      ) : (
        <>
          <p className="-mb-3 px-1 text-t14 text-sub">{list.loading && !list.items.length ? '불러오는 중…' : `${list.total}곳`}</p>
          <Table
            head={['이름', '종류', '지역', '파는 물건', '운영 상태', '']}
            empty={!list.loading && list.items.length === 0 ? <p className="px-6 py-10 text-center text-t15 text-sub">조건에 맞는 장소가 없어요.</p> : null}
          >
            {list.items.map((p) => (
              <PlaceTr key={p.placeId} p={p} onChanged={list.reload} />
            ))}
          </Table>
          <MoreButton list={list} />
        </>
      )}

      {creating && (
        <CreatePlaceSheet
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false)
            list.reload()
          }}
        />
      )}
    </>
  )
}

function PlaceTr({ p, onChanged }) {
  const c = placeCategory(p.category)
  return (
    <tr className="hover:bg-sky-50/40">
      <td className="px-4 py-3">
        <Link to={`/admin/places/${p.placeId}`} className="font-bold text-ink-strong hover:text-brand">
          {p.placeName}
        </Link>
        {/* 자동 운영으로 들어온 곳 (서버가 source를 주면 보여요) */}
        {p.source && p.source !== 'MANUAL' && (
          <span className="ml-1.5 rounded-full bg-ok-soft px-2 py-0.5 align-middle text-t12 font-bold text-ok">자동</span>
        )}
        <div className="text-t13 text-sub">{p.address}</div>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        <span className={`inline-flex items-center gap-1.5 font-medium ${c.tone === 'point' ? 'text-point' : 'text-brand'}`}>
          <Icon name={c.icon} size={18} />
          {c.label}
        </span>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">
        {shortRegion(p.sido ?? '')} {p.sigungu}
      </td>
      <td className="max-w-[220px] truncate px-4 py-3 text-sub">{p.products?.map((x) => x.productName).join(', ') || '-'}</td>
      <td className="px-4 py-3">
        <StatusSelect place={p} onChanged={onChanged} />
      </td>
      <td className="px-4 py-3 text-right">
        <Link to={`/admin/places/${p.placeId}`} className="inline-flex items-center gap-1 text-t14 font-bold text-brand hover:underline">
          관리 <Icon name="chevronRight" size={16} />
        </Link>
      </td>
    </tr>
  )
}

function CreatePlaceSheet({ onClose, onCreated }) {
  const { notify } = useSettings()
  const [f, setF] = useState({ placeName: '', category: 'MERCHANT', sido: '대구광역시', sigungu: '', address: '', products: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const ready = f.placeName.trim() && f.sido && f.sigungu.trim()

  const submit = async (e) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      await adminApi.createPlace({
        placeName: f.placeName.trim(),
        category: f.category,
        sido: f.sido,
        sigungu: f.sigungu.trim(),
        address: f.address.trim() || null,
        productNames: f.products
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      notify(`${f.placeName.trim()}을(를) 등록했어요.`)
      onCreated()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Sheet title="장소 등록" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <Field label="이름">
          <Input value={f.placeName} onChange={set('placeName')} placeholder="예: 새싹마트 구지점" maxLength={100} />
        </Field>
        <Field label="종류">
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(PLACE_CATEGORIES).map(([k, v]) => (
              <button
                key={k}
                type="button"
                aria-pressed={f.category === k}
                onClick={() => setF((x) => ({ ...x, category: k }))}
                className={`flex h-12 items-center justify-center gap-1.5 rounded-[14px] text-t15 font-bold ${
                  f.category === k ? 'bg-brand text-white' : 'bg-white text-ink ring-1 ring-sky-100'
                }`}
              >
                <Icon name={v.icon} size={18} />
                {v.label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="시·도">
            <select value={f.sido} onChange={set('sido')} className={`${selectCls} h-14 w-full`}>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field label="시·군·구">
            <Input value={f.sigungu} onChange={set('sigungu')} placeholder="예: 달성군" maxLength={30} />
          </Field>
        </div>
        <Field label="주소 (선택)">
          <Input value={f.address} onChange={set('address')} placeholder="예: 구지면 창리로 101" maxLength={200} />
        </Field>
        {f.category !== 'SHELTER' && (
          <Field label="파는 물건 (선택)" hint="쉼표(,)로 나눠 적어요. 예: 생수, 라면, 쌀">
            <Input value={f.products} onChange={set('products')} placeholder="생수, 라면, 쌀" />
          </Field>
        )}
        {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
        <Button type="submit" className="w-full" disabled={!ready} loading={busy}>
          등록하기
        </Button>
      </form>
    </Sheet>
  )
}

export function AdminPlaceDetail() {
  const { id } = useParams()
  const { notify } = useSettings()
  const place = useApi(qk.place(id), () => placeApi.get(id))
  const history = useApi(qk.placeHistory(id), () => adminApi.statusHistory(id))
  const [product, setProduct] = useState('')
  const [busy, setBusy] = useState(false)

  const reloadAll = () => {
    place.reload()
    history.reload()
  }

  const add = async (e) => {
    e.preventDefault()
    const name = product.trim()
    if (!name) return
    setBusy(true)
    try {
      await adminApi.addProduct(id, name)
      setProduct('')
      notify(`'${name}'을(를) 추가했어요.`)
      place.reload()
    } catch (err) {
      notify(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (x) => {
    try {
      await adminApi.removeProduct(id, x.productId)
      notify(`'${x.productName}'을(를) 뺐어요.`)
      place.reload()
    } catch (err) {
      notify(err.message)
    }
  }

  return (
    <>
      <Link to="/admin/places" className="flex w-fit items-center gap-1 text-t15 font-bold text-sub hover:text-brand">
        <Icon name="chevronLeft" size={18} /> 사용처 목록
      </Link>
      <Async state={place} rows={3}>
        {(p) => {
          const c = placeCategory(p.category)
          return (
            <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
              <div className="flex flex-col gap-5">
                <Card className="flex flex-wrap items-center gap-4 p-6">
                  <IconBox name={c.icon} tone={c.tone === 'point' ? 'point' : 'brand'} size="lg" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-t14 font-bold text-sub">
                      {c.label} · 장소 번호 {p.placeId}
                    </span>
                    <h1 className="text-t24 font-bold text-ink-strong">{p.placeName}</h1>
                    <span className="text-t15 text-sub">{[p.sido, p.sigungu, p.address].filter(Boolean).join(' ')}</span>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Status tone={PLACE_STATUS[p.status]?.tone}>{PLACE_STATUS[p.status]?.label ?? p.status}</Status>
                    <StatusSelect place={p} onChanged={reloadAll} />
                  </div>
                </Card>

                <Card className="flex flex-col gap-4 p-6">
                  <h2 className="text-t18 font-bold text-ink-strong">파는 물건</h2>
                  <div className="flex flex-wrap gap-2">
                    {p.products?.length ? (
                      p.products.map((x) => (
                        <span key={x.productId} className="inline-flex items-center gap-1 rounded-full bg-sky-50 py-1.5 pr-1.5 pl-4 text-t15 font-medium text-ink">
                          {x.productName}
                          <button
                            type="button"
                            onClick={() => remove(x)}
                            aria-label={`${x.productName} 빼기`}
                            className="grid size-7 place-items-center rounded-full text-sub hover:bg-white hover:text-danger"
                          >
                            <Icon name="x" size={16} />
                          </button>
                        </span>
                      ))
                    ) : (
                      <span className="text-t15 text-sub">등록된 물건이 없어요.</span>
                    )}
                  </div>
                  <form onSubmit={add} className="flex gap-2">
                    <Input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="물건 이름 (예: 생수)" maxLength={100} />
                    <Button type="submit" icon="plus" className="shrink-0" disabled={!product.trim()} loading={busy}>
                      추가
                    </Button>
                  </form>
                </Card>
              </div>

              <Card className="flex flex-col gap-4 self-start p-6">
                <h2 className="text-t18 font-bold text-ink-strong">운영 상태 이력</h2>
                <Async state={history} rows={2} isEmpty={(l) => !l?.length} empty={<p className="text-t15 text-sub">아직 바뀐 기록이 없어요.</p>}>
                  {(l) => (
                    <ol className="flex flex-col">
                      {[...l].reverse().map((h, i, arr) => (
                        <li key={h.historyId} className="relative flex gap-3 pb-5 last:pb-0">
                          {i < arr.length - 1 && <span className="absolute top-6 left-[7px] h-full w-0.5 bg-sky-100" />}
                          <span className={`mt-1.5 size-4 shrink-0 rounded-full ring-4 ring-white ${i === 0 ? 'bg-brand' : 'bg-sky-200'}`} />
                          <div className="flex flex-col">
                            <span className="text-t15 font-bold text-ink">
                              {PLACE_STATUS[h.previousStatus]?.label ?? h.previousStatus ?? '처음'} → {PLACE_STATUS[h.changedStatus]?.label ?? h.changedStatus}
                            </span>
                            <span className="text-t13 text-sub">{date(h.changedAt, { time: true })}</span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </Async>
              </Card>
            </div>
          )
        }}
      </Async>
    </>
  )
}
