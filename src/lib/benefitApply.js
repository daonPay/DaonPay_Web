import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// 내가 신청한 지원금 (이 기기에 저장)
// 서버에 '지원금 신청' API가 아직 없어서, 실제 신청은 지원금을 주는 곳(온라인·전화·방문)에서 하고
// 앱은 신청서 내용과 "언제, 어떻게 신청했는지"를 기억해 신청 내역에 보여 줘요.
// 회원마다 따로 보이게 userId를 같이 저장해요.
export const APPLY_METHODS = {
  APP: { label: '다온페이로 신청', icon: 'file' },
  ONLINE: { label: '온라인', icon: 'external' },
  PHONE: { label: '전화', icon: 'phone' },
  VISIT: { label: '직접 방문', icon: 'pin' },
}

// READY: 신청서를 만들었지만 아직 내지 않았어요 / APPLIED: 냈어요
export const APPLY_STATUS = {
  READY: { label: '신청서 준비됨', tone: 'warn', desc: '아직 내지 않았어요' },
  APPLIED: { label: '신청함', tone: 'ok', desc: '결과를 기다리는 중이에요' },
}

// 신청하는 이유 (고르기만 하면 돼요)
export const APPLY_REASONS = ['집이 물에 잠겼어요', '집이 부서지거나 불탔어요', '생활비가 부족해요', '병원비가 필요해요', '일을 못 하게 됐어요', '가게·농사 피해가 있어요']

const sameKey = (x, userId, serviceId) => x.userId === (userId ?? null) && x.serviceId === String(serviceId)

export const useApplied = create(
  persist(
    (set) => ({
      // { userId, serviceId, name, method, status, appliedAt, form: { name, phone, address, reasons, memo } }
      items: [],
      // 신청서 저장 (같은 지원금이면 덮어써요)
      save: (userId, it, data) =>
        set((s) => {
          const prev = s.items.find((x) => sameKey(x, userId, it.serviceId))
          const next = {
            userId: userId ?? null,
            serviceId: String(it.serviceId),
            name: it.serviceName,
            status: 'READY',
            ...prev,
            ...data,
            appliedAt: data.status === 'APPLIED' && prev?.status !== 'APPLIED' ? new Date().toISOString() : (prev?.appliedAt ?? new Date().toISOString()),
          }
          return { items: [next, ...s.items.filter((x) => !sameKey(x, userId, it.serviceId))] }
        }),
      // 예전 방식(방법만 고르고 '신청했어요') 호환
      add: (userId, it, method) =>
        set((s) => ({
          items: [
            { userId: userId ?? null, serviceId: String(it.serviceId), name: it.serviceName, method, status: 'APPLIED', appliedAt: new Date().toISOString() },
            ...s.items.filter((x) => !sameKey(x, userId, it.serviceId)),
          ],
        })),
      markApplied: (userId, serviceId) =>
        set((s) => ({ items: s.items.map((x) => (sameKey(x, userId, serviceId) ? { ...x, status: 'APPLIED', appliedAt: new Date().toISOString() } : x)) })),
      remove: (userId, serviceId) => set((s) => ({ items: s.items.filter((x) => !sameKey(x, userId, serviceId)) })),
    }),
    { name: 'daonpay.applied', storage: createJSONStorage(() => localStorage) },
  ),
)

// 지금 로그인한 사람의 신청 목록 (예전 기록은 status가 없어서 '신청함'으로 봐요)
export const myApplied = (items, userId) => items.filter((x) => x.userId === (userId ?? null)).map((x) => ({ status: 'APPLIED', ...x }))
export const appliedOf = (items, userId, serviceId) => myApplied(items, userId).find((x) => x.serviceId === String(serviceId))

// 준비할 것: 서버가 서류를 주면 그대로, 없으면 흔히 필요한 것
export function documentsOf(it) {
  const raw = it?.documents
  if (raw) return String(raw).split(/\n|,|·|;/).map((s) => s.trim()).filter(Boolean)
  return ['신분증 (주민등록증, 운전면허증 등)', '지원금 받을 통장 (본인 이름)', '재난 피해라면 피해 사진이나 피해 신고 확인서']
}

// 전화번호 꺼내기 (문의 글에서)
export const phoneOf = (it) => it?.contact?.match(/\d{2,4}-\d{3,4}-\d{4}|\b1\d{2,3}(-\d{4})?\b/)?.[0]

// 신청 진행 단계 (1 신청서 작성 → 2 신청 내기 → 3 심사 중 → 4 지원금 받음). got: 실제로 받은 기록
export const applyStep = (a, got) => (got ? 4 : a.status === 'APPLIED' ? 3 : 1)

export const applyStateText = (a, got) =>
  got ? '지원금이 들어왔어요' : a.status === 'APPLIED' ? '신청을 냈고, 주는 곳에서 심사하는 중이에요' : '신청서를 만들었지만 아직 내지 않았어요'
