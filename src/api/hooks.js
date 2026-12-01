import { useEffect, useState } from 'react'
import { useAuth } from '../auth/auth'

// 화면에서 API를 부르는 훅
// const { data, error, loading, reload } = useApi(() => walletApi.me(), [deps])
// - deps(숫자·글자)나 로그인 상태가 바뀌면 다시 불러와요.
export function useApi(fn, deps = [], { enabled = true } = {}) {
  const { token } = useAuth()
  const [tick, setTick] = useState(0)
  const key = JSON.stringify([...deps, token, tick, enabled])
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    fn()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((error) => alive && setState({ key, data: null, error }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const fresh = state.key === key
  return {
    data: enabled ? state.data : null,
    error: enabled && fresh ? state.error : null,
    loading: enabled && !fresh,
    reload: () => setTick((t) => t + 1),
  }
}

// 페이지 단위 목록 (더 보기)
// const list = usePaged((page) => merchantApi.list({ keyword, page, size: 20 }), [keyword])
export function usePaged(fn, deps = [], { enabled = true } = {}) {
  const { token } = useAuth()
  const [tick, setTick] = useState(0)
  const key = JSON.stringify([...deps, token, tick, enabled])
  const [want, setWant] = useState({ key: null, page: 0 })
  const page = want.key === key ? want.page : 0
  const [st, setSt] = useState({ key: null, page: -1, items: [], total: 0, totalPages: 0, error: null })

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    fn(page)
      .then((res) => {
        if (!alive) return
        const content = res?.content ?? []
        setSt((prev) => ({
          key,
          page,
          items: page > 0 && prev.key === key ? [...prev.items, ...content] : content,
          total: res?.totalElements ?? content.length,
          totalPages: res?.totalPages ?? 1,
          error: null,
        }))
      })
      .catch((error) => alive && setSt((prev) => ({ ...prev, key, page, items: prev.key === key ? prev.items : [], error })))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, page])

  const fresh = st.key === key
  return {
    items: enabled && fresh ? st.items : [],
    loading: enabled && !(fresh && st.page === page),
    error: enabled && fresh ? st.error : null,
    total: fresh ? st.total : 0,
    hasMore: fresh && page + 1 < st.totalPages,
    loadMore: () => setWant({ key, page: page + 1 }),
    reload: () => setTick((t) => t + 1),
  }
}
