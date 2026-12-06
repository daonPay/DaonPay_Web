import { useEffect, useRef, useState } from 'react'
import { loadLeaflet } from '../lib/leaflet'
import Icon from './ui/Icon'
import { Spinner } from './ui/kit'

// 핀 색: 대피소는 산호색, 나머지는 파란색 (선택한 핀은 크게)
const PIN = {
  SHELTER: { bg: '#f26b4a', icon: 'M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z' },
  PHARMACY: { bg: '#1f63e0', icon: 'M8.5 8.5l7 7M6 13.5 13.5 6a3.5 3.5 0 0 1 5 5L11 18.5a3.5 3.5 0 0 1-5-5Z' },
  MERCHANT: { bg: '#1f63e0', icon: 'M3 9 4.5 4h15L21 9M3 9h18v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v8h14v-8' },
  ETC: { bg: '#3b93f7', icon: 'M5 8h14l-1 13H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2' },
}

// 등록 안 된 실제 장소(지도 정보)는 흰 바탕 + 색 테두리로 흐리게
function pinHtml(category, on, unregistered) {
  const p = PIN[category] ?? PIN.ETC
  const size = on ? 46 : unregistered ? 30 : 36
  const bg = unregistered && !on ? '#fff' : p.bg
  const fg = unregistered && !on ? p.bg : '#fff'
  const border = unregistered && !on ? p.bg : '#fff'
  return `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${bg};border:3px solid ${border};box-shadow:0 4px 12px rgba(16,24,40,.22);display:grid;place-items:center;opacity:${unregistered && !on ? 0.9 : 1}">
    <svg style="transform:rotate(45deg)" width="${on ? 22 : unregistered ? 14 : 17}" height="${on ? 22 : unregistered ? 14 : 17}" viewBox="0 0 24 24" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${p.icon}"/></svg></div>`
}

const ME_HTML =
  '<div style="width:20px;height:20px;border-radius:50%;background:#1f63e0;border:4px solid #fff;box-shadow:0 0 0 8px rgba(31,99,224,.18),0 2px 6px rgba(0,0,0,.3)"></div>'

// 진짜 내 위치가 아닐 때(위치 권한 없음 → 사는 곳·기본 위치, 다른 지역 보기)의 기준점: 파란 점과 헷갈리지 않게 회색 십자
const BASE_HTML =
  '<div style="width:22px;height:22px;border-radius:50%;border:3px dashed #64748b;background:rgba(255,255,255,.7);display:grid;place-items:center"><div style="width:6px;height:6px;border-radius:50%;background:#64748b"></div></div>'

// 실제 지도 (오픈스트리트맵). places: [{ id, name, category, lat, lng }]
//   mine: center가 실제 내 위치(GPS)면 true → 파란 점, 아니면 회색 기준점
export default function PlaceMap({ center, places, selectedId, onSelect, height = 300, className = '', mine = true }) {
  const box = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const me = useRef(null)
  const fitted = useRef('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  // 지도 만들기
  useEffect(() => {
    let alive = true
    loadLeaflet()
      .then((L) => {
        if (!alive || !box.current || map.current) return
        const m = L.map(box.current, { zoomControl: false, attributionControl: true }).setView([center.lat, center.lng], 14)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(m)
        L.control.zoom({ position: 'bottomright' }).addTo(m)
        layer.current = L.layerGroup().addTo(m)
        map.current = m
        setReady(true)
      })
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
      map.current?.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 내 위치 점
  useEffect(() => {
    const L = window.L
    if (!ready || !L || !center) return
    const icon = mine
      ? L.divIcon({ html: ME_HTML, className: '', iconSize: [20, 20], iconAnchor: [10, 10] })
      : L.divIcon({ html: BASE_HTML, className: '', iconSize: [22, 22], iconAnchor: [11, 11] })
    const title = mine ? '내 위치' : `기준 위치: ${center.label ?? ''}`
    if (me.current) {
      me.current.setLatLng([center.lat, center.lng])
      me.current.setIcon(icon)
      me.current.options.title = title
    } else me.current = L.marker([center.lat, center.lng], { icon, zIndexOffset: 1000, title }).addTo(map.current)
  }, [ready, center, mine])

  // 장소 핀
  const pins = places.filter((p) => p.lat != null && p.lng != null)
  const pinKey = pins.map((p) => `${p.id}:${p.lat}`).join('|')
  useEffect(() => {
    const L = window.L
    if (!ready || !L) return
    layer.current.clearLayers()
    pins.forEach((p) => {
      const on = p.id === selectedId
      const mk = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          html: pinHtml(p.category, on, p.unregistered),
          className: '',
          iconSize: on ? [46, 46] : p.unregistered ? [30, 30] : [36, 36],
          iconAnchor: on ? [23, 46] : p.unregistered ? [15, 30] : [18, 36],
        }),
        zIndexOffset: on ? 900 : p.unregistered ? -100 : 0,
        title: p.name,
        keyboard: true,
      })
      mk.on('click', () => onSelect?.(p))
      mk.addTo(layer.current)
    })
    // 처음(또는 목록이 바뀌었을 때) 내 위치와 가까운 곳들이 다 보이게
    if (fitted.current !== pinKey && pins.length) {
      fitted.current = pinKey
      const near = pins.slice(0, 5).map((p) => [p.lat, p.lng]) // 가까운 5곳이 보이게
      map.current.fitBounds(L.latLngBounds([[center.lat, center.lng], ...near]).pad(0.2), { maxZoom: 16 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pinKey, selectedId])

  // 고른 곳으로 이동
  useEffect(() => {
    const p = pins.find((x) => x.id === selectedId)
    if (ready && p) map.current.panTo([p.lat, p.lng], { animate: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId])

  const recenter = () => map.current?.setView([center.lat, center.lng], 15, { animate: true })

  return (
    <div className={`relative isolate overflow-hidden rounded-[24px] bg-sky-50 ${className}`} style={{ height }}>
      <div ref={box} className="size-full" role="application" aria-label="장소 지도" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center text-brand">
          {error ? <p className="px-6 text-center text-t15 text-sub">{error}</p> : <Spinner className="size-8" />}
        </div>
      )}
      {ready && (
        <button
          type="button"
          onClick={recenter}
          aria-label={mine ? '내 위치로' : '기준 위치로'}
          className="absolute top-3 right-3 z-[500] grid size-11 place-items-center rounded-full bg-white text-brand shadow-[0_4px_12px_rgba(16,24,40,0.18)]"
        >
          <Icon name="pin" size={22} />
        </button>
      )}
    </div>
  )
}
