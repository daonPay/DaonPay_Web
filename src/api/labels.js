// 서버의 영어 코드값을 쉬운 우리말 + 아이콘 + 색으로 바꿔요.

export const DISASTER_TYPES = {
  FLOOD: { label: '홍수·침수', icon: 'flood' },
  HEAVY_RAIN: { label: '집중호우', icon: 'flood' },
  TYPHOON: { label: '태풍', icon: 'wind' },
  EARTHQUAKE: { label: '지진', icon: 'quake' },
  FIRE: { label: '화재', icon: 'fire' },
  WILDFIRE: { label: '산불', icon: 'fire' },
  HEAVY_SNOW: { label: '대설', icon: 'snow' },
  SNOW: { label: '대설', icon: 'snow' },
  HEAT_WAVE: { label: '폭염', icon: 'sun' },
  COLD_WAVE: { label: '한파', icon: 'snow' },
  LANDSLIDE: { label: '산사태', icon: 'mountain' },
  ETC: { label: '기타 재난', icon: 'alert' },
}
export const disasterType = (code) => DISASTER_TYPES[code] ?? { label: code || '재난', icon: 'alert' }

// 매칭 요청에 쓰는 피해 유형 (큰 아이콘 버튼으로 골라요)
export const DAMAGE_CHOICES = ['FLOOD', 'TYPHOON', 'FIRE', 'EARTHQUAKE', 'HEAVY_SNOW', 'LANDSLIDE', 'HEAT_WAVE', 'ETC']

export const REGIONS = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시',
  '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도',
]
// 집안 형편 (서버 IncomeBracket = 소득 구간) — 정확한 금액은 묻지 않고 가장 가까운 것을 골라요
// 어르신이 '소득 구간' 같은 말을 몰라도 고를 수 있게 화면에는 쉬운 말만 써요.
//   label: 내 형편 (고르는 버튼·내 정보)   rule: 지원금 조건 (이 형편까지 받을 수 있어요)
export const INCOME_BRACKETS = [
  { key: 'LOW', label: '많이 어려워요', rule: '형편이 많이 어려운 집' },
  { key: 'LOWER_MIDDLE', label: '조금 어려워요', rule: '형편이 조금 어려운 집까지' },
  { key: 'MIDDLE', label: '보통이에요', rule: '형편이 보통인 집까지' },
  { key: 'UPPER_MIDDLE', label: '조금 넉넉해요', rule: '형편이 조금 넉넉한 집까지' },
  { key: 'HIGH', label: '넉넉해요', rule: '형편과 상관없이 누구나' },
]
export const incomeLabel = (k) => INCOME_BRACKETS.find((b) => b.key === k)?.label ?? k
export const incomeRule = (k) => INCOME_BRACKETS.find((b) => b.key === k)?.rule ?? k
export const incomeRank = (k) => INCOME_BRACKETS.findIndex((b) => b.key === k)

export const shortRegion = (r) =>
  r.replace(/(특별자치시|특별자치도|특별시|광역시)$/, '').replace(/^(충청|전라|경상)(남|북)도$/, (_, a, b) => `${a[0]}${b}`).replace(/도$/, '')

export const APPLICATION_STATUS = {
  PENDING: { label: '접수됨', tone: 'brand', icon: 'clock' },
  REVIEWING: { label: '심사 중', tone: 'warn', icon: 'search' },
  APPROVED: { label: '지급 승인', tone: 'ok', icon: 'check' },
  REJECTED: { label: '반려', tone: 'danger', icon: 'x' },
  CANCELED: { label: '취소함', tone: 'gray', icon: 'x' },
}
export const applicationStatus = (s) => APPLICATION_STATUS[s] ?? { label: s, tone: 'gray', icon: 'clock' }
export const canCancel = (s) => s === 'PENDING' || s === 'REVIEWING'

export const DOCUMENT_STATUS = {
  PENDING: { label: '제출 전', tone: 'gray' },
  SUBMITTED: { label: '제출함', tone: 'brand' },
  VERIFIED: { label: '확인 완료', tone: 'ok' },
  REJECTED: { label: '다시 제출', tone: 'danger' },
}

export const MATCH_STATUS = {
  POTENTIAL_MATCH: { label: '받을 수 있어요', tone: 'ok', icon: 'check' },
  NEEDS_REVIEW: { label: '확인이 필요해요', tone: 'warn', icon: 'help' },
  NOT_MATCHED: { label: '해당 안 돼요', tone: 'gray', icon: 'x' },
}

// 사용처 종류 (서버 PlaceCategory)
export const PLACE_CATEGORIES = {
  MERCHANT: { label: '가게', icon: 'store', tone: 'brand' },
  PHARMACY: { label: '약국', icon: 'pill', tone: 'ok' },
  SHELTER: { label: '대피소', icon: 'shield', tone: 'point' },
  ETC: { label: '기타', icon: 'bag', tone: 'gray' },
}
export const placeCategory = (code) => PLACE_CATEGORIES[code] ?? { label: code || '장소', icon: 'pin', tone: 'gray' }

// 운영 상태 (서버 PlaceStatus)
export const PLACE_STATUS = {
  OPEN: { label: '운영 중', tone: 'ok' },
  SUSPENDED: { label: '잠시 중단', tone: 'warn' },
  CLOSED: { label: '운영 종료', tone: 'gray' },
}

export const TERMINAL_STATUS = {
  ACTIVE: { label: '사용 중', tone: 'ok' },
  INACTIVE: { label: '꺼짐', tone: 'gray' },
  BLOCKED: { label: '차단', tone: 'danger' },
}

export const PROPOSAL_STATUS = {
  PENDING: { label: '검토 대기', tone: 'warn' },
  APPROVED: { label: '승인', tone: 'ok' },
  REJECTED: { label: '반려', tone: 'gray' },
}

export const ROLES = { GENERAL: '일반', VULNERABLE: '먼저 돕는 분', ADMIN: '관리자' }

export const ELIGIBILITY_TYPES = {
  REGION: '사는 곳',
  DAMAGE_TYPE: '피해 종류',
  DAMAGE: '피해 종류',
  INCOME: '집안 형편',
  AGE: '나이',
  HOUSEHOLD: '함께 사는 가족',
  HOUSING: '주택',
}

// ── 숫자·날짜 ─────────────────────────────
export const won = (n) => `${Math.round(Number(n) || 0).toLocaleString('ko-KR')}원`

export function manwon(n) {
  const v = Math.round(Number(n) || 0)
  if (v >= 10000 && v % 10000 === 0) return `${(v / 10000).toLocaleString('ko-KR')}만 원`
  return won(v)
}

export function date(iso, { time = false } = {}) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const s = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
  return time ? `${s} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : s
}

// 신청 마감까지 남은 날 (지났으면 음수)
export function daysLeft(iso) {
  if (!iso) return null
  const end = new Date(iso)
  if (Number.isNaN(end.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  return Math.round((end - today) / 86400000)
}

export function periodState(start, end) {
  const now = Date.now()
  if (start && new Date(start).getTime() > now) return { open: false, label: '신청 전', tone: 'gray' }
  const left = daysLeft(end)
  if (left !== null && left < 0) return { open: false, label: '마감', tone: 'gray' }
  if (left !== null && left <= 7) return { open: true, label: left === 0 ? '오늘 마감' : `${left}일 남음`, tone: 'danger' }
  return { open: true, label: '신청 가능', tone: 'ok' }
}

// 고른 지역 이름: { region, district } → '경북 의성군' / '경상북도 전체' / '' (내 주변)
export const areaLabel = ({ region, district }) => (!region ? '' : district ? `${shortRegion(region)} ${district}` : `${region} 전체`)
