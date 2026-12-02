// 지원금 찾기에서 넣은 '내 조건' (나이·성별·세대주·자녀·혼자 사는지)
// 서버로 보내 저장하지 않고 이 기기에만 둬요. 다음에 들어와도 다시 넣지 않아도 돼요.
const KEY = 'daonpay.benefitProfile.v1'

export const EMPTY_PROFILE = { age: null, gender: null, householder: null, hasChildren: null, livesAlone: null }

export function loadProfile() {
  try {
    return { ...EMPTY_PROFILE, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return { ...EMPTY_PROFILE }
  }
}

export function saveProfile(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* 저장 못 해도 이번 화면에서는 돼요 */
  }
}

// 서버로 보낼 검색 조건 (모르는 건 빼요)
export function profileQuery(p) {
  const q = {}
  if (p.age != null) q.age = p.age
  if (p.gender) q.gender = p.gender
  if (p.householder != null) q.householder = p.householder
  if (p.hasChildren != null) q.hasChildren = p.hasChildren
  if (p.livesAlone != null) q.livesAlone = p.livesAlone
  return q
}
