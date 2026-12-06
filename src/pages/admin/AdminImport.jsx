import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, placeApi } from '../../api/endpoints'
import { placeCategory } from '../../api/labels'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, Spinner } from '../../components/ui/kit'
import { DEFAULT_CENTER, formatDistance } from '../../lib/geo'
import { loadLeaflet } from '../../lib/leaflet'
import { OSM_KINDS, realSource, rememberCoords, reverseAddress, searchReal } from '../../lib/osm'
import { AdminTitle } from './adminUi'

const RADII = [500, 1000, 2000, 3000]
const PIN_COLOR = { SHELTER: '#f26b4a', PHARMACY: '#1f63e0', MERCHANT: '#3b93f7' }

// 실제 장소 가져오기: 지도에서 위치 고르기 → 주변 실제 장소 찾기(오픈스트리트맵) → 골라서 사용처로 등록
export default function AdminImport() {
  const { notify } = useSettings()
  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [radius, setRadius] = useState(1000)
  const [kinds, setKinds] = useState(['PHARMACY', 'CONVENIENCE', 'MART', 'SHELTER'])
  const [found, setFound] = useState(null) // 검색 결과
  const [picked, setPicked] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(null) // { done, total, ok, fail: [] }
  const [registered, setRegistered] = useState(() => new Set()) // 이미 등록된 이름

  // 이미 서버에 등록된 장소 이름 (중복 등록 막기)
  const loadRegistered = () =>
    placeApi
      .list({ page: 0, size: 1000 })
      .then((r) => setRegistered(new Set((r?.content ?? []).map((p) => p.placeName))))
      .catch(() => {})
  useEffect(() => {
    loadRegistered()
  }, [])

  const search = async () => {
    setBusy(true)
    setError('')
    setFound(null)
    setPicked(new Set())
    try {
      const list = await searchReal(center, radius, kinds)
      setFound(list)
      // 등록 안 된 곳은 기본으로 골라 둬요 (최대 20곳)
      setPicked(new Set(list.filter((x) => !registered.has(x.name)).slice(0, 20).map((x) => x.osmId)))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const register = async () => {
    const targets = (found ?? []).filter((x) => picked.has(x.osmId))
    if (!targets.length) return
    setProgress({ done: 0, total: targets.length, ok: 0, fail: [] })
    let ok = 0
    const fail = []
    for (let i = 0; i < targets.length; i++) {
      const x = targets[i]
      try {
        const addr = await reverseAddress(x.lat, x.lng, x.tags)
        if (!addr.sido || !addr.sigungu) throw new Error('시·도나 시·군·구를 찾지 못했어요.')
        await adminApi.createPlace({ placeName: x.name.slice(0, 100), category: x.category, sido: addr.sido, sigungu: addr.sigungu.slice(0, 30), address: addr.address.slice(0, 200) || null, productNames: [] })
        rememberCoords([addr.sido, addr.sigungu, addr.address].filter(Boolean).join(' '), x.lat, x.lng)
        ok += 1
      } catch (e) {
        fail.push(`${x.name}: ${e.message}`)
      }
      setProgress({ done: i + 1, total: targets.length, ok, fail: [...fail] })
    }
    notify(`${ok}곳을 등록했어요.`)
    loadRegistered()
    setPicked(new Set())
  }

  const pickedCount = picked.size
  const running = progress && progress.done < progress.total

  return (
    <>
      <AdminTitle
        title="실제 장소 가져오기"
        desc={`지도에서 위치를 누르면 그 주변의 실제 약국·편의점·마트·대피소를 ${realSource() === 'kakao' ? '카카오맵' : '오픈스트리트맵'}에서 찾아요. 골라서 사용처로 등록해요.`}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
        <Card className="flex flex-col gap-4 p-5">
          <PickMap center={center} radius={radius} places={found ?? []} picked={picked} onPick={setCenter} onToggle={toggle} />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-t14 font-bold text-sub">찾을 범위</span>
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={`rounded-full px-3.5 py-2 text-t14 font-bold ${radius === r ? 'bg-brand text-white' : 'bg-sky-50 text-brand hover:bg-sky-100'}`}
              >
                {formatDistance(r)}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                navigator.geolocation?.getCurrentPosition(
                  (p) => setCenter({ lat: p.coords.latitude, lng: p.coords.longitude, label: '내 위치' }),
                  () => notify('내 위치를 찾지 못했어요.'),
                )
              }
              className="ml-auto flex items-center gap-1 rounded-full px-3 py-2 text-t14 font-bold text-sub hover:text-brand"
            >
              <Icon name="pin" size={16} /> 내 위치로
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-t14 font-bold text-sub">종류</span>
            {OSM_KINDS.map((k) => {
              const on = kinds.includes(k.key)
              return (
                <button
                  key={k.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setKinds((ks) => (on ? ks.filter((x) => x !== k.key) : [...ks, k.key]))}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-t14 font-bold ${on ? 'bg-brand text-white' : 'bg-white text-sub ring-1 ring-sky-100'}`}
                >
                  <Icon name={k.icon} size={16} />
                  {k.label}
                </button>
              )
            })}
          </div>
          <Button icon="search" onClick={search} loading={busy} disabled={!kinds.length}>
            이 위치 주변 실제 장소 찾기
          </Button>
          {error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{error}</p>}
          <p className="text-t13 text-mute">
            {realSource() === 'kakao'
              ? '장소 정보: 카카오맵. 대피소는 이름에 ‘대피소’가 들어간 곳을 찾아요.'
              : '장소 정보: © OpenStreetMap 기여자. 국내 동네는 가게 정보가 적어요. .env에 카카오 키(VITE_KAKAO_JS_KEY)를 넣으면 카카오맵으로 찾아요.'}
          </p>
        </Card>

        <Card className="flex max-h-[760px] flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 px-5 py-4">
            <span className="text-t17 font-bold text-ink-strong">찾은 곳 {found ? `${found.length}곳` : ''}</span>
            {found?.length > 0 && (
              <button
                type="button"
                onClick={() => setPicked(pickedCount ? new Set() : new Set(found.filter((x) => !registered.has(x.name)).map((x) => x.osmId)))}
                className="text-t14 font-bold text-brand"
              >
                {pickedCount ? '모두 빼기' : '모두 고르기'}
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto">
            {busy ? (
              <div className="grid place-items-center p-10 text-brand">
                <Spinner className="size-8" />
              </div>
            ) : !found ? (
              <p className="px-5 py-10 text-center text-t15 text-sub">왼쪽 지도에서 위치를 고르고 ‘찾기’를 눌러 주세요.</p>
            ) : found.length === 0 ? (
              <p className="px-5 py-10 text-center text-t15 text-sub">이 범위에는 찾은 곳이 없어요. 범위를 넓혀 보세요.</p>
            ) : (
              <ul className="divide-y divide-sky-100">
                {found.map((x) => {
                  const dup = registered.has(x.name)
                  const on = picked.has(x.osmId)
                  const c = placeCategory(x.category)
                  return (
                    <li key={x.osmId}>
                      <label className={`flex cursor-pointer items-center gap-3 px-5 py-3 ${dup ? 'opacity-50' : 'hover:bg-sky-50/50'}`}>
                        <input type="checkbox" checked={on} disabled={dup} onChange={() => toggle(x.osmId)} className="size-5 accent-[#1f63e0]" />
                        <span className={`grid size-9 shrink-0 place-items-center rounded-full ${x.category === 'SHELTER' ? 'bg-point-soft text-point' : 'bg-sky-50 text-brand'}`}>
                          <Icon name={c.icon} size={18} />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-t15 font-bold text-ink">{x.name}</span>
                          <span className="text-t13 text-sub">
                            {x.kind} · {formatDistance(x.distance)}
                            {dup && ' · 이미 등록됨'}
                          </span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="flex flex-col gap-2 border-t border-sky-100 p-4">
            {progress && (
              <div className="flex flex-col gap-1.5">
                <div className="h-2 overflow-hidden rounded-full bg-sky-50">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                </div>
                <p className="text-t13 text-sub">
                  {running ? `주소 확인하고 등록하는 중… ${progress.done}/${progress.total}` : `등록 완료 ${progress.ok}곳${progress.fail.length ? `, 실패 ${progress.fail.length}곳` : ''}`}
                </p>
                {!running && progress.fail.length > 0 && <p className="max-h-20 overflow-y-auto text-t12 text-danger">{progress.fail.join(' / ')}</p>}
              </div>
            )}
            <Button icon="plus" onClick={register} disabled={!pickedCount || running} loading={running}>
              {pickedCount ? `고른 ${pickedCount}곳 사용처로 등록` : '등록할 곳을 골라 주세요'}
            </Button>
            {progress && !running && progress.ok > 0 && (
              <Link to="/admin/places" className="text-center text-t14 font-bold text-brand hover:underline">
                사용처 관리에서 확인하기 →
              </Link>
            )}
          </div>
        </Card>
      </div>
    </>
  )
}

// 위치 고르는 지도: 누른 곳이 검색 중심, 찾은 곳은 점으로
function PickMap({ center, radius, places, picked, onPick, onToggle }) {
  const box = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    loadLeaflet().then((L) => {
      if (!alive || !box.current || map.current) return
      const m = L.map(box.current).setView([center.lat, center.lng], 15)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m)
      layer.current = L.layerGroup().addTo(m)
      m.on('click', (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng, label: '고른 위치' }))
      map.current = m
      setReady(true)
    })
    return () => {
      alive = false
      map.current?.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const L = window.L
    if (!ready || !L) return
    layer.current.clearLayers()
    L.circle([center.lat, center.lng], { radius, color: '#1f63e0', weight: 2, fillColor: '#63adff', fillOpacity: 0.08 }).addTo(layer.current)
    L.circleMarker([center.lat, center.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1f63e0', fillOpacity: 1 }).addTo(layer.current)
    places.forEach((p) => {
      const on = picked.has(p.osmId)
      L.circleMarker([p.lat, p.lng], { radius: on ? 8 : 6, color: '#fff', weight: 2, fillColor: PIN_COLOR[p.category] ?? '#3b93f7', fillOpacity: on ? 1 : 0.45 })
        .bindTooltip(p.name)
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e)
          onToggle(p.osmId)
        })
        .addTo(layer.current)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, center, radius, places, picked])

  useEffect(() => {
    if (ready) map.current.panTo([center.lat, center.lng])
  }, [ready, center])

  return <div ref={box} className="relative isolate h-[440px] overflow-hidden rounded-[18px] bg-sky-50" role="application" aria-label="위치 고르는 지도 (누르면 그 위치로)" />
}
