// 보기 설정 값 (글자 크기 · 화면 모드 · 읽는 빠르기)
// 노년층 사용자를 생각해 기본값을 '크게'(16px)로 둬요.
// 노안이 있는 분도 읽을 수 있게 5단계까지 키울 수 있어요. (가장 크게 = 보통의 약 1.5배)
export const FONT_SIZES = [
  { key: 'md', label: '보통', px: 15 },
  { key: 'lg', label: '크게', px: 16 },
  { key: 'xl', label: '아주 크게', px: 18 },
  { key: 'xxl', label: '더 크게', px: 20 },
  { key: 'max', label: '가장 크게', px: 22 },
]

export const DEFAULT_FONT_SIZE = 'lg'

// 읽어 주는 빠르기 (Web Speech API rate)
export const SPEECH_RATES = [
  { key: 'slow', label: '천천히', rate: 0.75 },
  { key: 'normal', label: '보통', rate: 0.92 },
  { key: 'fast', label: '빠르게', rate: 1.1 },
]

// 화면 모드: 고령층을 위한 '쉬운 화면'과 일반 사용자를 위한 '기본 화면'
// - senior: 큰 글씨, 큰 버튼 4개 홈, 결제 전 금액 한 번 더 확인, 결제 결과는 소리로도 알려 줘요
// - standard: 지금까지의 기본 화면
// 처음 들어오면 고르게 하고(null), 내 정보 · 홈의 '화면 바꾸기'로 언제든 바꿀 수 있어요.
export const MODES = {
  senior: { label: '쉬운 화면', desc: '글씨와 버튼이 크고, 꼭 필요한 기능만 있어요', fontSize: 'xl', speechRate: 'slow' },
  standard: { label: '기본 화면', desc: '더 많은 정보를 한 화면에서 봐요', fontSize: 'md', speechRate: 'normal' },
}
