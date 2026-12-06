// 오픈스트리트맵에서 실제 장소 찾기 (키 필요 없음)
// - 주변 장소: Overpass API
// - 좌표 → 주소: Nominatim 역지오코딩 (1초에 한 번)
import { REGIONS } from '../api/labels'
import { distanceMeters } from './geo'
import { KAKAO_KEY, searchKakao } from './kakao'

export const OSM_KINDS = [
  { key: 'PHARMACY', label: '약국', icon: 'pill', query: (a) => [`nwr["amenity"="pharmacy"](${a});`] },
  { key: 'CONVENIENCE', label: '편의점', icon: 'store', category: 'MERCHANT', query: (a) => [`nwr["shop"="convenience"](${a});`] },
  { key: 'MART', label: '마트', icon: 'cart', category: 'MERCHANT', query: (a) => [`nwr["shop"~"^(supermarket|grocery|greengrocer)$"](${a});`] },
  {
    key: 'SHELTER',
    label: '대피소',
    icon: 'shield',
    query: (a) => [
      `nwr["emergency"="assembly_point"](${a});`,
      `nwr["amenity"="shelter"]["shelter_type"!~"public_transport|picnic_shelter|weather_shelter|lean_to|basic_hut"](${a});`,
      `nwr["name"~"대피소|대피시설|대피장소"](${a});`,
      // 공식 대피소 정보가 적어서 학교(운동장·체육관)와 행정복지센터도 같이 찾아요
      `nwr["amenity"="school"]["name"~"초등학교|중학교|고등학교"](${a});`,
      `nwr["amenity"="townhall"]["name"~"행정복지센터|주민센터|읍사무소|면사무소"](${a});`,
    ],
  },
]

const categoryOf = (tags) => {
  if (tags.amenity === 'pharmacy') return { category: 'PHARMACY', kind: '약국' }
  if (tags.shop === 'convenience') return { category: 'MERCHANT', kind: '편의점' }
  if (/^(supermarket|grocery|greengrocer)$/.test(tags.shop ?? '')) return { category: 'MERCHANT', kind: '마트' }
  if (tags.amenity === 'school') return { category: 'SHELTER', kind: '학교 운동장·체육관', backup: true }
  if (tags.amenity === 'townhall') return { category: 'SHELTER', kind: '행정복지센터', backup: true }
  return { category: 'SHELTER', kind: '대피소' }
}

const OVERPASS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']

// center 주변 radius(m) 안의 실제 장소들 → [{ osmId, name, category, kind, lat, lng, distance, tags }]
export async function searchOsm(center, radius, kinds) {
  const around = `around:${radius},${center.lat},${center.lng}`
  const parts = OSM_KINDS.filter((k) => kinds.includes(k.key)).flatMap((k) => k.query(around))
  if (!parts.length) return []
  const ql = `[out:json][timeout:25];(${parts.join('')});out center tags 300;`
  let lastErr
  for (const url of OVERPASS) {
    try {
      // 응답이 없는 서버는 12초만 기다리고 다음 서버로
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), 12000)
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: ql }), signal: ctl.signal }).finally(() => clearTimeout(timer))
      if (!res.ok) throw new Error(`장소 검색 서버가 응답하지 않아요 (${res.status}). 잠시 후 다시 해 주세요.`)
      const json = await res.json()
      const seen = new Set()
      return (json.elements ?? [])
        .map((e) => {
          const lat = e.lat ?? e.center?.lat
          const lng = e.lon ?? e.center?.lon
          const t = e.tags ?? {}
          const name = t['name:ko'] || t.name
          if (!name || lat == null) return null
          const c = categoryOf(t)
          return { osmId: `${e.type}/${e.id}`, name, ...c, lat, lng, distance: distanceMeters(center, { lat, lng }), tags: t }
        })
        .filter((x) => x && !seen.has(`${x.name}|${x.category}`) && seen.add(`${x.name}|${x.category}`))
        .sort((a, b) => a.distance - b.distance)
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error('장소 검색 서버가 응답하지 않아요. 잠시 후 다시 해 주세요.') : e
    }
  }
  throw lastErr ?? new Error('장소를 찾지 못했어요.')
}

// 실제 장소 찾기: 카카오 키가 있으면 카카오맵(국내 정보 정확), 없으면 오픈스트리트맵
export const realSource = () => (KAKAO_KEY ? 'kakao' : 'osm')
// 카카오가 안 되면(키가 없거나, 이 주소가 카카오에 등록되지 않음 — 예: 아이패드에서 http://10.x.x.x:5173) 오픈스트리트맵으로 대신 찾아요
export const searchReal = (center, radius, kinds) =>
  KAKAO_KEY ? searchKakao(center, radius, kinds).catch(() => searchOsm(center, radius, kinds)) : searchOsm(center, radius, kinds)

// 좌표 → 시·도 / 시·군·구 / 상세 주소 (서버 장소 등록에 필요)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let queue = Promise.resolve()

const fullSido = (name) => {
  if (!name) return ''
  const s = name.replace(/\s/g, '')
  return REGIONS.find((r) => r === s) ?? REGIONS.find((r) => r.slice(0, 2) === s.slice(0, 2)) ?? name
}

export function reverseAddress(lat, lng, tags = {}) {
  // 카카오 결과처럼 주소가 이미 있으면 그걸 나눠 써요: '대구 달성군 구지면 창리로 11' → 대구광역시 / 달성군 / 구지면 창리로 11
  const full = tags['addr:full']
  if (full && /\S+\s+\S+/.test(full)) {
    const [a, b, ...rest] = full.split(/\s+/)
    const sido = fullSido(a)
    if (REGIONS.includes(sido)) {
      // '경기 성남시 분당구 …'처럼 시 아래 구가 있으면 시군구에 같이 넣어요
      // 세종특별자치시는 시·군·구가 없어요 → 시·군·구 칸에 '세종시', 나머지는 모두 상세 주소
      if (sido === '세종특별자치시') return Promise.resolve({ sido, sigungu: '세종시', address: [b, ...rest].join(' ') })
      const second = /시$/.test(b) && /구$/.test(rest[0] ?? '') ? `${b} ${rest.shift()}` : b
      return Promise.resolve({ sido, sigungu: second, address: rest.join(' ') })
    }
  }
  const job = queue.then(async () => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=ko&zoom=18&lat=${lat}&lon=${lng}`
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    await wait(1100)
    if (!res.ok) throw new Error('주소를 찾지 못했어요.')
    const j = await res.json()
    const a = j.address ?? {}
    const metro = [a.city, a.province, a.state].find((v) => /(특별시|광역시|특별자치시)$/.test(v ?? ''))
    const sido = fullSido(metro || a.province || a.state || '')
    const sigungu =
      (metro ? a.county || a.borough || a.city_district || a.district : a.city || a.county || a.town) || a.borough || a.suburb || ''
    const road = tags['addr:street'] || a.road || ''
    const no = tags['addr:housenumber'] || a.house_number || ''
    const detail = tags['addr:full'] || [a.town || a.village || a.quarter || '', road, no].filter(Boolean).join(' ')
    return { sido, sigungu, address: detail || (j.display_name ?? '').split(',').slice(0, 2).join(' ').trim() }
  })
  queue = job.catch(() => null)
  return job
}

// 가져온 장소의 정확한 좌표를 기기에 저장 → 같은 브라우저의 사용자 지도에서 주소 검색 없이 바로 정확한 핀
export function rememberCoords(fullAddress, lat, lng) {
  try {
    const key = 'daonpay.geocode.v1'
    const c = JSON.parse(localStorage.getItem(key) || '{}')
    c[fullAddress] = { lat, lng }
    localStorage.setItem(key, JSON.stringify(c))
  } catch {
    /* 무시 */
  }
}
