import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// 지원금 찾기에서 넣은 '내 조건' (나이·성별·세대주·자녀·혼자 사는지) — 클라이언트 전역 상태(Zustand)
// 서버로 보내 저장하지 않고 이 기기에만 둬요(persist). 다음에 들어와도 다시 넣지 않아도 되고,
// 목록 화면과 상세 화면이 같은 조건을 바로 같이 써요.
export const EMPTY_PROFILE = { age: null, gender: null, householder: null, hasChildren: null, livesAlone: null }

export const useBenefitProfile = create(
  persist(
    (set) => ({
      ...EMPTY_PROFILE,
      setField: (key, value) => set({ [key]: value }),
      reset: () => set(EMPTY_PROFILE),
    }),
    { name: 'daonpay.benefitProfile', storage: createJSONStorage(() => localStorage) },
  ),
)

// 화면에서 쓰는 '조건 값만' 꺼내기 (함수는 빼고)
export const pickProfile = (s) => ({ age: s.age, gender: s.gender, householder: s.householder, hasChildren: s.hasChildren, livesAlone: s.livesAlone })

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
