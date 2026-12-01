import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// { token, user, isLoggedIn, login, signup, logout, requireAuth, openLogin }
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth는 AuthProvider 안에서 사용해야 해요.')
  return ctx
}
