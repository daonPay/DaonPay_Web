import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// 지원금 찾기에서 넣은 '내 조건' (나이·사는 곳·소득 구간 + 성별·세대주·자녀·혼자 사는지)
// 나이·사는 곳·소득 구간은 회원가입 때 넣은 값으로 처음 채워져요. — 클라이언트 전역 상태(Zustand)
// 서버로 보내 저장하지 않고 이 기기에만 둬요(persist). 다음에 들어와도 다시 넣지 않아도 되고,
// 목록 화면과 상세 화면이 같은 조건을 바로 같이 써요.
// monthlyIncome(원) · householdSize(가구원 수): 한 달 소득으로 incomeBracket을 정해요 (lib/income.js)
export const EMPTY_PROFILE = { age: null, region: null, district: null, incomeBracket: null, monthlyIncome: null, householdSize: null, gender: null, householder: null, hasChildren: null, livesAlone: null }

export const useBenefitProfile = create(
  persist(
    (set) => ({
      ...EMPTY_PROFILE,
      setField: (key, value) => set({ [key]: value }),
      // 한 달 소득 저장: 소득 구간과 '혼자 사는지'도 같이 정해요
      setIncome: (monthlyIncome, householdSize, incomeBracket) =>
        set((s) => ({ monthlyIncome, householdSize, incomeBracket, livesAlone: householdSize ? householdSize === 1 : s.livesAlone })),
      reset: () => set(EMPTY_PROFILE),
    }),
    { name: 'daonpay.benefitProfile', storage: createJSONStorage(() => localStorage) },
  ),
)

// 화면에서 쓰는 '조건 값만' 꺼내기 (함수는 빼고)
export const pickProfile = (s) => ({
  age: s.age,
  region: s.region,
  district: s.district,
  incomeBracket: s.incomeBracket,
  monthlyIncome: s.monthlyIncome,
  householdSize: s.householdSize,
  gender: s.gender,
  householder: s.householder,
  hasChildren: s.hasChildren,
  livesAlone: s.livesAlone,
})

// 서버(/api/support-programs)로 보낼 검색 조건: 사는 곳만 서버가 걸러 줘요 (전국 대상 사업도 함께 와요)
// 나이·소득 등 나머지 조건은 앱이 3단계로 맞춰 봐요 (lib/benefitMatch.js)
export function profileQuery(p) {
  return p.region ? { region: p.region } : {}
}

// 서버 GET/PATCH /api/users/me 응답으로 이 기기의 조건을 채워요 (다른 기기에서 로그인해도 같은 조건)
//   서버: gender('MALE'|'FEMALE'), householdHead, childrenCount → 앱: gender, householder, hasChildren
export function fillProfileFromServer(me) {
  if (!me) return
  const { setField } = useBenefitProfile.getState()
  for (const k of ['age', 'region', 'district', 'incomeBracket', 'monthlyIncome', 'householdSize']) if (me[k] != null && me[k] !== '') setField(k, me[k])
  if (me.householdSize != null) setField('livesAlone', me.householdSize === 1)
  if (me.gender === 'MALE' || me.gender === 'FEMALE') setField('gender', me.gender)
  if (me.householdHead != null) setField('householder', me.householdHead)
  if (me.childrenCount != null) setField('hasChildren', me.childrenCount > 0)
}
