import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { userApi } from '../api/endpoints'
import { deriveUser, useAuthStore } from '../stores/authStore'
import { useBenefitProfile } from '../lib/benefitProfile'

// 로그인 훅: 상태는 Zustand(useAuthStore)에, 화면 이동이 필요한 동작은 여기에서 만들어요.
// 예전 AuthContext와 같은 모양을 돌려줘서 화면 코드는 그대로 써요.
// { token, user, isLoggedIn, login, signup, logout, requireAuth, openLogin, finishAuth }
//
// 가입 없이 둘러보다가, 로그인이 꼭 필요한 순간(결제·잔액·말로 찾기)에만 로그인 화면으로 보내요.
// 로그인이 끝나면 보던 화면으로 돌아와서 하려던 일을 이어서 해요.
export function useAuth() {
  const navigate = useNavigate()
  const location = useLocation()
  const token = useAuthStore((s) => s.token)
  const saved = useAuthStore((s) => s.saved)
  const user = useMemo(() => deriveUser(token, saved), [token, saved])

  const login = useCallback(async ({ email, password }) => {
    const res = await userApi.login({ email, password })
    if (!res?.accessToken) throw new Error('로그인 응답에 토큰이 없어요.')
    const u = { userId: res.userId, name: res.name, role: res.role, email }
    useAuthStore.getState().setSession(res.accessToken, u)
    // 다른 기기에서 로그인해도 가입 때 넣은 나이·사는 곳·형편으로 바로 맞춰 보이게 (서버에 /users/me가 생기면)
    userApi
      .me()
      .then((me) => {
        const { setField } = useBenefitProfile.getState()
        for (const k of ['age', 'region', 'district', 'incomeBracket', 'monthlyIncome', 'householdSize']) if (me?.[k] != null && me[k] !== '') setField(k, me[k])
      })
      .catch(() => {})
    return u
  }, [])

  const signup = useCallback(
    async (form) => {
      await userApi.signup(form)
      return login({ email: form.email, password: form.password })
    },
    [login],
  )

  const logout = useCallback(() => useAuthStore.getState().clear(), [])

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
      if (useAuthStore.getState().token) {
        fn?.()
        return
      }
      useAuthStore.getState().setPending(fn ?? null)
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
      const { pending, setPending } = useAuthStore.getState()
      setPending(null)
      if (!admin && pending) setTimeout(pending, 50)
    },
    [navigate],
  )

  return { token, user, isLoggedIn: !!token, login, signup, logout, requireAuth, openLogin, finishAuth }
}
