import { useCallback, useEffect, useState } from 'react'
import { shortRegion } from '../api/labels'
import { useBenefitProfile } from './benefitProfile'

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
// 위치를 못 찾으면 회원가입 때 넣은 '사는 곳(시·군·구)'을 기준으로 보여 줘요. 그것도 없으면 기본 위치.
// goHome(): 내 위치 대신 사는 곳(예: 경상북도 의성군)을 기준으로 보기 — 사는 곳에 재난이 났을 때 그 동네 대피소·가게 보기
export function homeArea() {
  const { region, district } = useBenefitProfile.getState()
  return region && district ? { region, district, label: `${shortRegion(region)} ${district}` } : null
}

async function homeCenter() {
  const home = homeArea()
  if (!home) return null
  const hit = await geocodePlace({ sido: home.region, sigungu: home.district })
  return hit ? { lat: hit.lat, lng: hit.lng, label: `사는 곳(${home.label})`, home: true } : null
}

export function useMyLocation({ preferHome = false } = {}) {
  const [state, setState] = useState({ pos: null, status: 'loading', message: '' })

  const fallback = useCallback((message) => {
    setState({ pos: DEFAULT_CENTER, status: 'fallback', message })
    homeCenter().then((pos) => pos && setState((s) => (s.status === 'fallback' ? { ...s, pos } : s)))
  }, [])

  const locate = useCallback(() => {
    // http://10.x.x.x처럼 https가 아닌 주소에서는 브라우저가 위치를 아예 알려 주지 않아요
    if (!window.isSecureContext) {
      fallback('이 주소(https가 아님)에서는 내 위치를 찾을 수 없어요.')
      return
    }
    if (!navigator.geolocation) {
      fallback('이 브라우저는 위치 찾기를 지원하지 않아요.')
      return
    }
    setState((s) => ({ ...s, status: 'loading' }))
    const ok = (p) => setState({ pos: { lat: p.coords.latitude, lng: p.coords.longitude, label: '내 위치' }, status: 'ok', message: '' })
    // 맥·노트북은 GPS가 없어서 '정확하게' 찾기가 자주 실패하거나 오래 걸려요.
    // 그래서 정확하게 한 번 → 안 되면 와이파이 기준(대략)으로 한 번 더 찾아요.
    const why = (e) =>
      e.code === 1
        ? '위치 권한이 꺼져 있어요. 주소창 왼쪽 아이콘에서 위치를 허용해 주세요.'
        : e.code === 3
          ? '내 위치를 찾는 데 시간이 너무 오래 걸렸어요.'
          : '내 위치를 찾지 못했어요. 맥이라면 시스템 설정 > 개인정보 보호 및 보안 > 위치 서비스에서 브라우저를 켜 주세요.'
    navigator.geolocation.getCurrentPosition(ok, (e) => {
      if (e.code === 1) return fallback(why(e))
      navigator.geolocation.getCurrentPosition(ok, (e2) => fallback(why(e2)), { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 })
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 })
  }, [fallback])

  const goHome = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }))
    const pos = await homeCenter()
    if (pos) setState({ pos, status: 'home', message: '' })
    else locate()
  }, [locate])

  useEffect(() => {
    const t = setTimeout(preferHome ? goHome : locate, 0)
    return () => clearTimeout(t)
  }, [locate, goHome, preferHome])

  return { ...state, locate, goHome, home: homeArea() }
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

// 고른 지역(시·도, 시·군·구)의 가운데 좌표 — 내 주변이 아닌 다른 지역의 가게·대피소를 볼 때
//   region만 있으면 시·도 가운데, district까지 있으면 시·군·구 가운데
export function useAreaCenter(region, district) {
  const key = region ? `${region}|${district ?? ''}` : ''
  const [st, setSt] = useState({ key: '', pos: null })
  useEffect(() => {
    if (!key) return undefined
    let alive = true
    geocodePlace({ sido: region, sigungu: district || undefined }).then((hit) => {
      if (!alive) return
      const label = district ? `${shortRegion(region)} ${district}` : region
      setSt({ key, pos: hit ? { lat: hit.lat, lng: hit.lng, label } : null })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (!key) return null
  return { pos: st.key === key ? st.pos : null, loading: st.key !== key, failed: st.key === key && !st.pos }
}
