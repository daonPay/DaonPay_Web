import { create } from 'zustand'
import { onUnauthorized, readToken, tokenStore, userStore } from '../api/client'
import { queryClient } from '../lib/queryClient'

// 로그인 상태 (클라이언트 전역 상태 → Zustand)
// 저장은 Zustand persist 대신 api/client.js의 tokenStore·userStore를 그대로 써요.
// 탭마다 로그인을 따로 두는 규칙(sessionStorage)이 거기 있어서, 관리자 탭과 사용자 탭을 같이 열어도 섞이지 않아요.
export const useAuthStore = create((set) => ({
  token: tokenStore.get(),
  saved: userStore.get(), // 서버에 '내 정보' API가 없어서 로그인 응답(이름·역할)을 저장해 써요
  pending: null, // 로그인 뒤에 이어서 할 일 (requireAuth)

  setSession: (token, user) => {
    userStore.set(user)
    tokenStore.set(token)
    set({ token, saved: user })
  },
  clear: () => {
    tokenStore.set(null)
    userStore.set(null)
    set({ token: null, saved: null })
    queryClient.clear() // 다른 사람의 잔액·내역 캐시가 남지 않게
  },
  setPending: (fn) => set({ pending: fn }),
}))

// 서버가 401을 주면(토큰 만료 등) 로그아웃 상태로
onUnauthorized(() => useAuthStore.setState({ token: null }))

// 역할은 토큰에 든 값을 믿어요 (서버도 토큰으로 관리자인지 판단해요)
export function deriveUser(token, saved) {
  if (!token) return null
  const t = readToken(token)
  if (!t?.userId) return saved
  if (saved && saved.userId === t.userId) return { ...saved, role: t.role ?? saved.role }
  return { userId: t.userId, name: '회원', role: t.role }
}
