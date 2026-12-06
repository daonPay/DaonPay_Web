import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../stores/authStore'

// 화면에서 서버 데이터를 불러오는 훅 (TanStack Query 위에서 동작)
//   const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
//   → { data, error, loading, reload, query }
// - 키(api/queryKeys.js)가 같으면 여러 화면이 같은 캐시를 써요.
// - 키 뒤에 '누구로 로그인했는지'를 자동으로 붙여요. 다른 계정의 캐시가 섞여 보이지 않게요.
// - 돌려주는 모양(data·error·loading·reload)은 예전 훅과 같아서 화면 코드는 거의 그대로예요.
//   TanStack Query의 원래 결과가 필요하면 query를 쓰면 돼요.
function useOwner() {
  return useAuthStore((s) => (s.token ? (s.saved?.userId ?? 'me') : 'guest'))
}

export function useApi(key, fn, { enabled = true, ...options } = {}) {
  const owner = useOwner()
  const query = useQuery({ queryKey: [...key, { owner }], queryFn: () => fn(), enabled, ...options })
  return {
    data: enabled ? (query.data ?? null) : null,
    error: enabled ? (query.error ?? null) : null,
    loading: enabled && query.isPending,
    reload: () => query.refetch(),
    query,
  }
}

// 페이지 단위 목록 (더 보기) — 서버 응답 { content, totalElements, totalPages }
//   const list = usePaged(qk.places(filter), (page) => placeApi.list({ ...filter, page, size: 20 }))
export function usePaged(key, fn, { enabled = true, ...options } = {}) {
  const owner = useOwner()
  const query = useInfiniteQuery({
    queryKey: [...key, { owner, paged: true }],
    queryFn: ({ pageParam }) => fn(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, _all, lastPage) => (lastPage + 1 < (last?.totalPages ?? 1) ? lastPage + 1 : undefined),
    enabled,
    ...options,
  })
  const pages = query.data?.pages ?? []
  return {
    items: enabled ? pages.flatMap((p) => p?.content ?? []) : [],
    loading: enabled && (query.isPending || query.isFetchingNextPage),
    error: enabled ? (query.error ?? null) : null,
    total: pages[0]?.totalElements ?? pages[0]?.content?.length ?? 0,
    hasMore: !!query.hasNextPage,
    loadMore: () => query.fetchNextPage(),
    reload: () => query.refetch(),
    query,
  }
}
