import { useCallback, useEffect, useState } from 'react'

// 내 위치를 못 찾을 때 보여 줄 기본 위치: 대구소프트웨어마이스터고 근처 (대구 달성군 구지면)
export const DEFAULT_CENTER = { lat: 35.6626, lng: 128.4136, label: '대구 달성군 구지면' }

// 두 좌표 사이 거리(미터)
export function distanceMeters(a, b) {
  const R = 6371000
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

export const formatDistance = (m) => (m == null ? '' : m < 1000 ? `${m}m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`)
export const walkMinutes = (m) => (m == null ? null : Math.max(1, Math.round(m / 67))) // 걸음 약 4km/h

// 내 위치 (브라우저 위치 권한). https 또는 localhost에서만 동작해요.
export function useMyLocation() {
  const [state, setState] = useState({ pos: null, status: 'loading', message: '' })

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ pos: DEFAULT_CENTER, status: 'fallback', message: '이 브라우저는 위치 찾기를 지원하지 않아요.' })
      return
    }
    setState((s) => ({ ...s, status: 'loading' }))
    navigator.geolocation.getCurrentPosition(
      (p) => setState({ pos: { lat: p.coords.latitude, lng: p.coords.longitude, label: '내 위치' }, status: 'ok', message: '' }),
      (e) =>
        setState({
          pos: DEFAULT_CENTER,
          status: 'fallback',
          message: e.code === 1 ? '위치 권한이 꺼져 있어요.' : '내 위치를 찾지 못했어요.',
        }),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    )
  }, [])

  useEffect(() => {
    const t = setTimeout(locate, 0)
    return () => clearTimeout(t)
  }, [locate])

  return { ...state, locate }
}

// ── 주소 → 좌표 (서버 지도 API가 생기기 전 임시) ──
// 오픈스트리트맵 무료 주소 검색(Nominatim)을 써요. 이용 규칙상 1초에 한 번만 묻고, 결과는 기기에 저장해 다시 묻지 않아요.
const CACHE_KEY = 'daonpay.geocode.v1'
const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}
const writeCache = (c) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c))
  } catch {
    /* 저장 못 해도 괜찮아요 */
  }
}

let queue = Promise.resolve()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function lookup(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&accept-language=ko&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`geocode ${res.status}`)
  const [hit] = await res.json()
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
}

// 장소 하나의 좌표: 상세 주소 → 안 되면 시·군·구 중심 (approx: true)
export function geocodePlace(p) {
  const full = [p.sido, p.sigungu, p.address].filter(Boolean).join(' ')
  const area = [p.sido, p.sigungu].filter(Boolean).join(' ')
  const cache = readCache()
  if (cache[full] !== undefined) return Promise.resolve(cache[full])
  const job = queue.then(async () => {
    const c = readCache()
    if (c[full] !== undefined) return c[full]
    let hit
    try {
      hit = await lookup(full)
      await wait(1100)
      if (!hit && area && area !== full) {
        const a = c[`area:${area}`] !== undefined ? c[`area:${area}`] : await lookup(area)
        if (c[`area:${area}`] === undefined) {
          c[`area:${area}`] = a
          await wait(1100)
        }
        hit = a ? { ...a, approx: true } : null
      }
    } catch {
      return null // 네트워크 문제면 저장하지 않고 다음에 다시
    }
    c[full] = hit
    writeCache(c)
    return hit
  })
  queue = job.catch(() => null)
  return job
}
