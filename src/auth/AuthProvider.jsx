import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { onUnauthorized, readToken, tokenStore, userStore } from '../api/client'
import { userApi } from '../api/endpoints'
import { AuthContext } from './auth'

// 가입 없이 둘러보다가, 로그인이 꼭 필요한 순간(결제·잔액·말로 찾기)에만 로그인 화면으로 보내요.
// 로그인이 끝나면 보던 화면으로 돌아와서 하려던 일을 이어서 해요.
export default function AuthProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [token, setToken] = useState(() => tokenStore.get())
  // 서버에 '내 정보' API가 없어서 로그인 응답(이름·역할)을 기기에 저장해 써요.
  const [saved, setSaved] = useState(() => userStore.get())
  // 역할은 토큰에 든 값을 믿어요 (저장된 정보가 다른 계정 것이어도 서버와 똑같이 판단).
  const user = useMemo(() => {
    if (!token) return null
    const t = readToken(token)
    if (!t?.userId) return saved
    if (saved && saved.userId === t.userId) return { ...saved, role: t.role ?? saved.role }
    return { userId: t.userId, name: '회원', role: t.role }
  }, [token, saved])
  const pending = useRef(null) // 로그인 뒤에 이어서 할 일

  // 서버가 401을 주면(토큰 만료 등) 로그아웃 상태로 바꿔요.
  useEffect(() => onUnauthorized(() => setToken(null)), [])

  const login = useCallback(async ({ email, password }) => {
    const res = await userApi.login({ email, password })
    if (!res?.accessToken) throw new Error('로그인 응답에 토큰이 없어요.')
    const u = { userId: res.userId, name: res.name, role: res.role, email }
    userStore.set(u)
    setSaved(u)
    tokenStore.set(res.accessToken)
    setToken(res.accessToken)
    return u
  }, [])

  const signup = useCallback(
    async (form) => {
      await userApi.signup(form)
      return login({ email: form.email, password: form.password })
    },
    [login],
  )

  const logout = useCallback(() => {
    tokenStore.set(null)
    userStore.set(null)
    setToken(null)
  }, [])

  // 로그인 화면으로 (지금 보던 화면을 기억해요)
  const openLogin = useCallback(
    (reason) => {
      const from = `${location.pathname}${location.search}`
      navigate('/login', { state: { from: from.startsWith('/login') || from.startsWith('/signup') ? '/' : from, reason } })
    },
    [location, navigate],
  )

  // 로그인 돼 있으면 바로 실행, 아니면 로그인 화면 → 로그인 뒤 돌아와서 실행
  const requireAuth = useCallback(
    (fn, reason) => {
      if (tokenStore.get()) {
        fn?.()
        return
      }
      pending.current = fn ?? null
      openLogin(reason)
    },
    [openLogin],
  )

  // 로그인/가입 화면이 끝나면 부르는 함수
  // 관리자는 관리자 화면으로, 일반 사용자는 관리자 화면으로 가지 않게 해요.
  const finishAuth = useCallback(
    (from = '/', who) => {
      const admin = who?.role === 'ADMIN'
      const dest = admin ? (from.startsWith('/admin') ? from : '/admin') : from.startsWith('/admin') ? '/' : from
      navigate(dest, { replace: true })
      const fn = admin ? null : pending.current
      pending.current = null
      if (fn) setTimeout(fn, 50)
    },
    [navigate],
  )

  const value = useMemo(
    () => ({ token, user, isLoggedIn: !!token, login, signup, logout, requireAuth, openLogin, finishAuth }),
    [token, user, login, signup, logout, requireAuth, openLogin, finishAuth],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
