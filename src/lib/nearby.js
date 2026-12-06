import { useEffect, useState } from 'react'
import { mapApi, placeApi } from '../api/endpoints'
import { useAuth } from '../auth/auth'
import { distanceMeters, geocodePlace } from './geo'
import { searchReal } from './osm'

// 가까운 장소 찾기
// 1) 서버 지도 API(GET /map/places/search)가 있으면 그걸 써요 (서버가 거리순으로 줘요).
// 2) 아직 없으면: 등록된 장소 목록(GET /places)을 받아 주소로 위치를 찾고, 내 위치에서 가까운 순으로 정렬해요.
// 결과: { items: [{ id, name, category, address, lat, lng, distance, approx, available, raw }], loading, error, source, locating, missing }
export function useNearbyPlaces({ center, category, keyword, region, exclude }) {
  const { token } = useAuth()
  const [st, setSt] = useState({ key: '', items: [], error: null, source: null, locating: 0, missing: 0, done: false })
  const key = JSON.stringify([center?.lat, center?.lng, category, keyword, region, exclude, token])

  useEffect(() => {
    if (!center) return undefined
    let alive = true
    const set = (patch) => alive && setSt((s) => ({ ...(s.key === key ? s : { items: [], error: null, source: null, locating: 0, missing: 0, done: false }), key, ...patch }))
    const keep = (list) => list.filter((p) => (exclude ? p.category !== exclude : true))
    const sortByDistance = (list) => [...list].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))

    const fromPlaces = async () => {
      const res = await placeApi.list({ category, region: region || undefined, keyword: keyword || undefined, status: 'OPEN', page: 0, size: 100 })
      const base = keep(res?.content ?? []).map((p) => ({
        id: p.placeId,
        name: p.placeName,
        category: p.category,
        address: [p.sido, p.sigungu, p.address].filter(Boolean).join(' '),
        lat: null,
        lng: null,
        distance: null,
        available: p.isActive !== false,
        raw: p,
      }))
      set({ items: base, source: 'address', locating: base.length, done: false })
      // 주소로 위치 찾기 (하나씩, 찾을 때마다 지도에 반영)
      let items = base
      let missing = 0
      for (let i = 0; i < base.length; i++) {
        const g = await geocodePlace(base[i].raw)
        if (!alive) return
        if (g) items = items.map((x, k) => (k === i ? { ...x, lat: g.lat, lng: g.lng, approx: !!g.approx, distance: distanceMeters(center, g) } : x))
        else missing += 1
        set({ items: sortByDistance(items), locating: base.length - i - 1, missing })
      }
      set({ done: true })
    }

    const run = async () => {
      // 지역이나 이름으로 거르면 서버 지도 API 대신 목록으로 (지도 API에 그 조건이 없어요)
      if (!region && !keyword) {
        try {
          const list = await mapApi.search({ latitude: center.lat, longitude: center.lng, radiusMeters: 10000, category })
          if (!alive) return
          const items = keep(Array.isArray(list) ? list : []).map((p) => ({
            id: p.placeId,
            name: p.name,
            category: p.category,
            address: p.address,
            lat: p.latitude,
            lng: p.longitude,
            distance: p.distanceMeters ?? distanceMeters(center, { lat: p.latitude, lng: p.longitude }),
            available: p.available !== false,
            external: !p.placeId,
            raw: p,
          }))
          set({ items: sortByDistance(items), source: 'server', done: true })
          return
        } catch (e) {
          if (e.status === 0 || (e.status === 401 && e.code !== 'AUTH_001')) {
            set({ error: e, done: true })
            return
          }
          // 404·500 등: 서버에 아직 지도 API가 없어요 → 주소로 찾기
        }
      }
      try {
        await fromPlaces()
      } catch (e) {
        set({ error: e, done: true })
      }
    }
    run()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const fresh = st.key === key
  return {
    items: fresh ? st.items : [],
    error: fresh ? st.error : null,
    source: fresh ? st.source : null,
    locating: fresh ? st.locating : 0,
    missing: fresh ? st.missing : 0,
    loading: !center || !fresh || (!st.done && st.items.length === 0 && !st.error),
  }
}

// ── 지도에 공개된 주변 실제 장소 (오픈스트리트맵, 로그인 필요 없음) ──
// 관리자가 등록하지 않은 곳이라 '지원금 결제 확인 안 됨'으로 같이 보여 줘요.
const OSM_CACHE = 'daonpay.real.v2'
const kindsFor = (category, exclude) =>
  category === 'SHELTER'
    ? ['SHELTER']
    : category === 'PHARMACY'
      ? ['PHARMACY']
      : category === 'MERCHANT'
        ? ['CONVENIENCE', 'MART']
        : category === 'ETC'
          ? []
          : exclude === 'SHELTER'
            ? ['PHARMACY', 'CONVENIENCE', 'MART']
            : ['PHARMACY', 'CONVENIENCE', 'MART', 'SHELTER']

export function useOsmNearby({ center, category, exclude, keyword, enabled = true, radius = 2000 }) {
  const kinds = kindsFor(category, exclude)
  const key = center ? `${center.lat.toFixed(3)},${center.lng.toFixed(3)}|${kinds.join(',')}|${radius}` : ''
  const [st, setSt] = useState({ key: '', items: [], error: null })

  useEffect(() => {
    if (!enabled || !center || !kinds.length) return undefined
    let alive = true
    let cache = {}
    try {
      cache = JSON.parse(sessionStorage.getItem(OSM_CACHE) || '{}')
    } catch {
      cache = {}
    }
    if (cache[key]) {
      const t = setTimeout(() => alive && setSt({ key, items: cache[key], error: null }), 0)
      return () => {
        alive = false
        clearTimeout(t)
      }
    }
    searchReal(center, radius, kinds)
      .then((list) => {
        const items = list.map((x) => ({
          id: `osm:${x.osmId}`,
          name: x.name,
          category: x.category,
          kind: x.kind,
          backup: !!x.backup,
          address: x.tags?.['addr:full'] || [x.tags?.['addr:street'], x.tags?.['addr:housenumber']].filter(Boolean).join(' '),
          phone: x.tags?.phone,
          lat: x.lat,
          lng: x.lng,
          distance: x.distance,
          unregistered: true,
        }))
        try {
          sessionStorage.setItem(OSM_CACHE, JSON.stringify({ ...cache, [key]: items }))
        } catch {
          /* 저장 못 해도 괜찮아요 */
        }
        if (alive) setSt({ key, items, error: null })
      })
      .catch((e) => alive && setSt({ key, items: [], error: e }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled])

  const fresh = st.key === key && enabled && kinds.length > 0
  const q = (keyword ?? '').trim()
  return {
    items: fresh ? st.items.filter((x) => !q || x.name.includes(q)) : [],
    loading: enabled && kinds.length > 0 && !!center && st.key !== key,
    error: fresh ? st.error : null,
  }
}

// 등록된 곳 + 지도의 실제 장소 합치기 (이름이 같거나 60m 안의 같은 종류면 등록된 곳만 남겨요)
const norm = (s) => (s ?? '').replace(/\s|\(.*?\)/g, '').toLowerCase()
export function mergePlaces(registered, osm) {
  const names = new Set(registered.map((p) => norm(p.name)))
  const extra = osm.filter(
    (o) =>
      !names.has(norm(o.name)) &&
      !registered.some((r) => r.lat != null && r.category === o.category && distanceMeters(r, o) < 60),
  )
  return [...registered, ...extra].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
}
