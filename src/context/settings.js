import { useEffect } from 'react'
import { DEFAULT_FONT_SIZE, FONT_SIZES, MODES, SPEECH_RATES } from '../config/display'
import { useSettingsStore } from '../stores/settingsStore'
import { clearScreenText, notify, readScreen, replay, setScreenText, speak, spokenAt, stopSpeaking, useUiStore } from '../stores/uiStore'

export { DEFAULT_FONT_SIZE, FONT_SIZES, MODES, SPEECH_RATES }

// 보기 설정 · 읽어 주기 · 알림을 한 번에 쓰는 훅
// 상태는 Zustand 스토어(stores/settingsStore, stores/uiStore)에 있고, 이 훅은 예전 Context와 같은 모양으로 묶어 줘요.
// 새 코드에서는 필요한 값만 스토어에서 바로 고르면(selector) 그 값이 바뀔 때만 다시 그려져서 더 좋아요.
//   const voiceGuide = useSettingsStore((s) => s.voiceGuide)
export function useSettings() {
  const fontSize = useSettingsStore((s) => s.fontSize)
  const voiceGuide = useSettingsStore((s) => s.voiceGuide)
  const mode = useSettingsStore((s) => s.mode)
  const setFontSize = useSettingsStore((s) => s.setFontSize)
  const setVoiceGuide = useSettingsStore((s) => s.setVoiceGuide)
  const setMode = useSettingsStore((s) => s.setMode)
  const stepFontSize = useSettingsStore((s) => s.stepFontSize)
  const speechRate = useSettingsStore((s) => s.speechRate)
  const setSpeechRate = useSettingsStore((s) => s.setSpeechRate)
  const toast = useUiStore((s) => s.toast)
  const speaking = useUiStore((s) => s.speaking)
  return {
    fontSize,
    setFontSize,
    stepFontSize,
    speechRate,
    setSpeechRate,
    voiceGuide,
    setVoiceGuide,
    mode,
    senior: mode === 'senior',
    setMode,
    speaking,
    toast,
    notify,
    speak,
    stopSpeaking,
    replay,
    readScreen,
    spokenAt,
  }
}

// 화면 설명 읽어 주기
// 각 화면에서 지금 보이는 내용을 문장으로 만들어 넘기면, '화면 읽어 주기'가 켜져 있을 때 읽어 줘요.
//   useScreenSpeech(data ? `잔액은 ${won(data.balance)}이에요.` : null)
// - text가 null이면(아직 불러오는 중) 기다렸다가, 내용이 생기거나 바뀌면 읽어요.
// - 자동 읽기가 꺼져 있어도 설명은 등록해 둬서, '이 화면 듣기' 버튼으로 언제든 들을 수 있어요.
export function useScreenSpeech(text) {
  const voiceGuide = useSettingsStore((s) => s.voiceGuide) // 필요한 값만 골라요
  const ready = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : ''
  useEffect(() => {
    if (!ready) return undefined
    setScreenText(ready)
    return () => clearScreenText(ready)
  }, [ready])
  useEffect(() => {
    if (!voiceGuide || !ready) return undefined
    // 내용이 다 불러와질 때까지 잠깐 기다렸다가 한 번만 읽어요
    const t = setTimeout(() => {
      const path = window.location.pathname
      const key = gist(ready)
      // 같은 화면에서 숫자만 바뀌었거나(잔액·개수 새로 받음) 뒤에 내용이 붙은 정도면 다시 읽지 않아요
      //  → 읽다가 처음부터 다시 읽거나 중간에 다른 말로 바뀌는 문제를 막아요. 단계가 바뀌면 첫 문장이 달라져서 읽어요.
      if (lastAuto.path === path && lastAuto.key === key) return
      lastAuto = { path, key }
      speak(ready, { screen: true })
    }, 900)
    return () => clearTimeout(t)
  }, [ready, voiceGuide])
}

// 화면 설명의 앞부분(숫자 빼고)으로 '같은 내용인지' 봐요
let lastAuto = { path: '', key: '' }
const gist = (t) => t.replace(/[\d,.]+/g, '').replace(/\s+/g, '').slice(0, 24)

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
