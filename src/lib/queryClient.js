import { QueryClient } from '@tanstack/react-query'

// 서버 상태(서버에서 받아 오는 데이터)는 TanStack Query가 맡아요.
// - staleTime 30초: 30초 안에 같은 화면을 다시 열면 서버에 다시 묻지 않고 캐시를 바로 보여 줘요.
// - 4xx 오류(로그인 필요, 권한 없음, 없는 데이터)는 다시 시도해도 같으니 바로 멈추고, 그 밖의 오류만 한 번 더 시도해요.
// - 창으로 돌아오면(refetchOnWindowFocus) 잔액처럼 바뀌었을 수 있는 데이터를 새로 받아요.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (count, error) => !(error?.status >= 400 && error?.status < 500) && count < 1,
      refetchOnWindowFocus: true,
    },
  },
})
