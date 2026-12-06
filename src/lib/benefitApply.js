import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// 내가 신청한 지원금 (이 기기에 저장)
// 서버에 '지원금 신청' API가 아직 없어서, 신청은 지원금을 주는 곳(온라인·전화·방문)에서 하고
// 앱은 "언제, 어떻게 신청했는지"를 기억해 '신청·받은' 탭과 지원금 화면에 보여 줘요.
// 회원마다 따로 보이게 userId를 같이 저장해요.
export const APPLY_METHODS = {
  ONLINE: { label: '온라인', icon: 'external' },
  PHONE: { label: '전화', icon: 'phone' },
  VISIT: { label: '직접 방문', icon: 'pin' },
}

export const useApplied = create(
  persist(
    (set) => ({
      items: [], // { userId, serviceId, name, method, appliedAt }
      add: (userId, it, method) =>
        set((s) => ({
          items: [
            { userId: userId ?? null, serviceId: String(it.serviceId), name: it.serviceName, method, appliedAt: new Date().toISOString() },
            ...s.items.filter((x) => !(x.userId === (userId ?? null) && x.serviceId === String(it.serviceId))),
          ],
        })),
      remove: (userId, serviceId) => set((s) => ({ items: s.items.filter((x) => !(x.userId === (userId ?? null) && x.serviceId === String(serviceId))) })),
    }),
    { name: 'daonpay.applied', storage: createJSONStorage(() => localStorage) },
  ),
)

// 지금 로그인한 사람의 신청 목록
export const myApplied = (items, userId) => items.filter((x) => x.userId === (userId ?? null))
export const appliedOf = (items, userId, serviceId) => myApplied(items, userId).find((x) => x.serviceId === String(serviceId))

// 준비할 것: 서버가 서류를 주면 그대로, 없으면 흔히 필요한 것
export function documentsOf(it) {
  const raw = it?.documents
  if (raw) return String(raw).split(/\n|,|·|;/).map((s) => s.trim()).filter(Boolean)
  return ['신분증 (주민등록증, 운전면허증 등)', '지원금 받을 통장 (본인 이름)', '재난 피해라면 피해 사진이나 피해 신고 확인서']
}
