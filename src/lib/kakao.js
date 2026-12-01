// 카카오맵 장소 검색 (국내 약국·편의점·마트 정보가 정확해요)
// .env 에 VITE_KAKAO_JS_KEY=<카카오 개발자 'JavaScript 키'> 를 넣으면 켜져요.
// 키가 없으면 오픈스트리트맵 검색을 대신 써요.
import { distanceMeters } from './geo'

export const KAKAO_KEY = import.meta.env.VITE_KAKAO_JS_KEY || ''

let loading = null
function loadKakao() {
  if (window.kakao?.maps?.services) return Promise.resolve(window.kakao)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&libraries=services&autoload=false`
    s.onload = () => window.kakao.maps.load(() => resolve(window.kakao))
    s.onerror = () => {
      loading = null
      reject(new Error('카카오맵을 불러오지 못했어요. 키와 사이트 도메인 등록을 확인해 주세요.'))
    }
    document.head.appendChild(s)
  })
  return loading
}

// 우리 종류 → 카카오 카테고리 코드 / 검색어
const KAKAO_KINDS = {
  PHARMACY: { code: 'PM9', category: 'PHARMACY', kind: '약국' },
  CONVENIENCE: { code: 'CS2', category: 'MERCHANT', kind: '편의점' },
  MART: { code: 'MT1', category: 'MERCHANT', kind: '마트' },
  SHELTER: { keyword: '대피소', category: 'SHELTER', kind: '대피소' },
}

function searchOne(kakao, center, radius, k) {
  const ps = new kakao.maps.services.Places()
  const opts = { location: new kakao.maps.LatLng(center.lat, center.lng), radius: Math.min(radius, 20000), sort: kakao.maps.services.SortBy.DISTANCE }
  return new Promise((resolve) => {
    const done = (data, status) => resolve(status === kakao.maps.services.Status.OK ? data : [])
    if (k.code) ps.categorySearch(k.code, done, opts)
    else ps.keywordSearch(k.keyword, done, opts)
  })
}

// searchOsm 과 같은 모양으로 돌려줘요 → [{ osmId, name, category, kind, lat, lng, distance, tags }]
export async function searchKakao(center, radius, kinds) {
  const kakao = await loadKakao()
  const lists = await Promise.all(kinds.filter((k) => KAKAO_KINDS[k]).map((k) => searchOne(kakao, center, radius, KAKAO_KINDS[k]).then((d) => [k, d])))
  const seen = new Set()
  return lists
    .flatMap(([k, data]) =>
      data.map((d) => {
        const lat = Number(d.y)
        const lng = Number(d.x)
        return {
          osmId: `kakao/${d.id}`,
          name: d.place_name,
          category: KAKAO_KINDS[k].category,
          kind: KAKAO_KINDS[k].kind,
          lat,
          lng,
          distance: d.distance ? Number(d.distance) : distanceMeters(center, { lat, lng }),
          tags: { 'addr:full': d.road_address_name || d.address_name, phone: d.phone, url: d.place_url },
        }
      }),
    )
    .filter((x) => !seen.has(x.osmId) && seen.add(x.osmId))
    .sort((a, b) => a.distance - b.distance)
}
