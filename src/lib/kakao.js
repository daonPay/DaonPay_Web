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
// - 카카오 '마트'(MT1)는 대형마트만이라, 동네 슈퍼·식자재마트는 검색어로 더 찾아요
// - 대피소는 카테고리가 없어서 이름에 대피소·대피시설·대피장소가 들어간 곳을 찾아요
const KAKAO_KINDS = {
  PHARMACY: { searches: [{ code: 'PM9' }], category: 'PHARMACY', kind: '약국' },
  CONVENIENCE: { searches: [{ code: 'CS2' }], category: 'MERCHANT', kind: '편의점' },
  MART: {
    searches: [{ code: 'MT1' }, { keyword: '슈퍼마켓' }, { keyword: '식자재마트' }, { keyword: '하나로마트' }],
    // 검색어 결과 중 편의점(이마트24 등)·음식점은 빼요
    keep: (d) => d.category_group_code === 'MT1' || (/슈퍼마켓|마트|식자재/.test(d.category_name ?? '') && d.category_group_code !== 'CS2'),
    category: 'MERCHANT',
    kind: '마트',
  },
  // 카카오맵에는 공식 대피소가 거의 없어요(의성군 20km 안에 0곳). 그래서 재난 때 대피 장소로 지정되는
  // 학교(운동장·체육관 = 지진 옥외대피장소·임시주거시설)와 행정복지센터도 '대피할 수 있는 곳'으로 같이 보여 줘요.
  SHELTER: {
    searches: [{ keyword: '대피소' }, { keyword: '대피시설' }, { keyword: '대피장소' }, { code: 'SC4' }, { code: 'PO3' }],
    keep: (d) =>
      d.category_group_code === 'SC4'
        ? /초등학교|중학교|고등학교/.test(d.place_name) && !/학원|분교장/.test(d.place_name)
        : d.category_group_code === 'PO3'
          ? /행정복지센터|주민센터|읍사무소|면사무소/.test(d.place_name)
          : !/무더위|한파쉼터/.test(d.place_name),
    kindOf: (d) => (d.category_group_code === 'SC4' ? '학교 운동장·체육관' : d.category_group_code === 'PO3' ? '행정복지센터' : '대피소'),
    category: 'SHELTER',
    kind: '대피소',
  },
}

const MAX_PAGES = 3 // 카카오는 한 번에 15곳, 최대 3쪽(45곳)까지 줘요

// 한 가지 검색을 끝 쪽까지 (예전에는 첫 15곳만 받아서 가게가 많은 곳에서 가까운 곳이 빠졌어요)
function searchAll(kakao, center, radius, q) {
  const ps = new kakao.maps.services.Places()
  const S = kakao.maps.services.Status
  const opts = { location: new kakao.maps.LatLng(center.lat, center.lng), radius: Math.min(radius, 20000), sort: kakao.maps.services.SortBy.DISTANCE }
  return new Promise((resolve, reject) => {
    const all = []
    const done = (data, status, pagination) => {
      if (status === S.ERROR) return all.length ? resolve(all) : reject(new Error('카카오 장소 검색이 실패했어요. 잠시 후 다시 해 주세요. (하루 검색 한도를 넘었을 수도 있어요)'))
      if (status === S.OK) all.push(...data)
      if (status === S.OK && pagination?.hasNextPage && pagination.current < MAX_PAGES) pagination.nextPage()
      else resolve(all)
    }
    if (q.code) ps.categorySearch(q.code, done, opts)
    else ps.keywordSearch(q.keyword, done, opts)
  })
}

async function searchOne(kakao, center, radius, k) {
  const lists = await Promise.all(k.searches.map((q) => searchAll(kakao, center, radius, q)))
  return lists.flat().filter((d) => (k.keep ? k.keep(d) : true))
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
          kind: KAKAO_KINDS[k].kindOf?.(d) ?? KAKAO_KINDS[k].kind,
          backup: k === 'SHELTER' && (d.category_group_code === 'SC4' || d.category_group_code === 'PO3'), // 공식 대피소가 아닌 '대피할 수 있는 곳'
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
