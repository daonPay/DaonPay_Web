import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_FONT_SIZE, FONT_SIZES, MODES, SettingsContext } from './settings'

const FONT_KEY = 'daonpay.fontSize'
const VOICE_KEY = 'daonpay.voiceGuide'
const MODE_KEY = 'daonpay.mode'

const load = (k, d) => {
  try {
    return localStorage.getItem(k) ?? d
  } catch {
    return d
  }
}
const save = (k, v) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* 저장 못 해도 괜찮아요 */
  }
}

// 보기 설정(글자 크기·화면 읽어 주기)과 화면 알림(토스트)을 앱 전체에서 함께 써요.
export default function SettingsProvider({ children }) {
  const [fontSize, setFontSize] = useState(() => load(FONT_KEY, DEFAULT_FONT_SIZE))
  const [voiceGuide, setVoiceGuide] = useState(() => load(VOICE_KEY, 'off') === 'on')
  const [mode, setModeState] = useState(() => {
    const m = load(MODE_KEY, null)
    return MODES[m] ? m : null // null: 아직 고르지 않음
  })
  // 모드를 바꾸면 그 모드에 맞는 글자 크기도 함께 바꿔요 (그 뒤에 글자 크기만 따로 바꿀 수도 있어요)
  const setMode = useCallback((m) => {
    if (!MODES[m]) return
    setModeState(m)
    save(MODE_KEY, m)
    setFontSize(MODES[m].fontSize)
  }, [])
  const [speaking, setSpeaking] = useState(false)
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  const lastScreen = useRef('') // 마지막으로 읽은 '화면 설명' (다시 듣기용)
  const spokenAt = useRef(0)

  const notify = useCallback((message) => {
    clearTimeout(timer.current)
    setToast({ message, id: Date.now() })
    timer.current = setTimeout(() => setToast(null), 2600)
  }, [])

  // text를 읽어요. screen: true면 '화면 설명'으로 기억해 두고 다시 듣기에 써요.
  const speak = useCallback(
    (text, { screen = false } = {}) => {
      const synth = window.speechSynthesis
      if (!text) return
      if (!synth) {
        notify('이 브라우저는 음성 안내를 지원하지 않아요.')
        return
      }
      if (screen) {
        lastScreen.current = text
        spokenAt.current = Date.now()
      }
      synth.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'ko-KR'
      u.rate = 0.92
      u.onstart = () => setSpeaking(true)
      u.onend = () => setSpeaking(false)
      u.onerror = () => setSpeaking(false)
      synth.speak(u)
    },
    [notify],
  )

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [])

  const replay = useCallback(() => speak(lastScreen.current || '이 화면에 대한 설명이 아직 없어요.', { screen: true }), [speak])

  useEffect(() => {
    const px = FONT_SIZES.find((f) => f.key === fontSize)?.px ?? 16
    document.documentElement.style.setProperty('--app-font-size', `${px}px`)
    save(FONT_KEY, fontSize)
  }, [fontSize])

  useEffect(() => {
    document.documentElement.dataset.mode = mode ?? 'standard'
  }, [mode])

  useEffect(() => {
    save(VOICE_KEY, voiceGuide ? 'on' : 'off')
    if (!voiceGuide) window.speechSynthesis?.cancel()
  }, [voiceGuide])

  // 화면 읽어 주기가 켜져 있으면, 누른 버튼의 이름도 짧게 읽어 줘요. (숫자판, 탭, 메뉴 등)
  useEffect(() => {
    if (!voiceGuide) return undefined
    const onClick = (e) => {
      const el = e.target.closest?.('button, a, [role="tab"], [role="radio"], [role="switch"]')
      if (!el || el.dataset.noSpeak !== undefined) return
      const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()
      if (label && label.length <= 30) speak(label)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [voiceGuide, speak])

  const value = useMemo(
    () => ({
      fontSize,
      setFontSize,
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
      spokenAt,
    }),
    [fontSize, voiceGuide, mode, setMode, speaking, toast, notify, speak, stopSpeaking, replay],
  )
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
