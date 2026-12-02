import { createContext, useContext, useEffect } from 'react'

// 노년층 사용자를 생각해 기본값을 '크게'(16px)로 둬요.
export const FONT_SIZES = [
  { key: 'md', label: '보통', px: 15 },
  { key: 'lg', label: '크게', px: 16 },
  { key: 'xl', label: '아주 크게', px: 18 },
]

export const DEFAULT_FONT_SIZE = 'lg'

// 화면 모드: 고령층을 위한 '쉬운 화면'과 일반 사용자를 위한 '기본 화면'
// - senior: 큰 글씨, 큰 버튼 4개 홈, 결제 전 금액 한 번 더 확인, 결제 결과는 소리로도 알려 줘요
// - standard: 지금까지의 기본 화면
// 처음 들어오면 고르게 하고(null), 내 정보 · 홈의 '화면 바꾸기'로 언제든 바꿀 수 있어요.
export const MODES = {
  senior: { label: '쉬운 화면', desc: '글씨와 버튼이 크고, 꼭 필요한 기능만 있어요', fontSize: 'xl' },
  standard: { label: '기본 화면', desc: '더 많은 정보를 한 화면에서 봐요', fontSize: 'md' },
}

export const SettingsContext = createContext(null)

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings는 SettingsProvider 안에서 사용해야 해요.')
  return ctx
}

// 화면 설명 읽어 주기
// 각 화면에서 지금 보이는 내용을 문장으로 만들어 넘기면, '화면 읽어 주기'가 켜져 있을 때 읽어 줘요.
//   useScreenSpeech(data ? `잔액은 ${won(data.balance)}이에요.` : null)
// - text가 null이면(아직 불러오는 중) 기다렸다가, 내용이 생기거나 바뀌면 읽어요.
export function useScreenSpeech(text) {
  const { voiceGuide, speak } = useSettings()
  const ready = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''
  useEffect(() => {
    if (!voiceGuide || !ready) return undefined
    const t = setTimeout(() => speak(ready, { screen: true }), 500)
    return () => clearTimeout(t)
  }, [ready, voiceGuide, speak])
}

// 여러 문장을 이어 붙이기 (빈 것은 빼고)
export const sentences = (...parts) => parts.flat().filter(Boolean).join(' ')

// 목록 이름을 '가, 나, 다 등 n곳' 처럼
export function listOut(names, unit = '곳', max = 3) {
  const n = names.length
  if (!n) return ''
  const head = names.slice(0, max).join(', ')
  return n > max ? `${head} 등 모두 ${n}${unit}` : `${head}, 모두 ${n}${unit}`
}

// 받침에 맞는 조사 붙이기:  josa('대피소', '을/를') → '대피소를',  josa('사용처', '이에요/예요') → '사용처예요'
export function josa(word, pair) {
  const w = String(word ?? '')
  const [withB, withoutB] = pair.split('/')
  const code = w.charCodeAt(w.length - 1) - 0xac00
  // 숫자는 읽는 소리 기준 (0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔 → 받침 있음)
  const hasBatchim = code >= 0 && code <= 11171 ? code % 28 !== 0 : /[013678lmnr]$/i.test(w)
  // '으로/로'는 ㄹ 받침이면 '로'
  if (withB === '으로' && ((code >= 0 && code % 28 === 8) || /[178]$/.test(w))) return w + withoutB
  return w + (hasBatchim ? withB : withoutB)
}
