import { create } from 'zustand'
import { SPEECH_RATES } from '../config/display'
import { useSettingsStore } from './settingsStore'

// 화면 잠깐 상태 (저장하지 않는 클라이언트 전역 상태 → Zustand)
//   toast: 화면 아래 알림, speaking: 지금 읽는 중인지
export const useUiStore = create((set) => ({
  toast: null,
  speaking: false,
  setSpeaking: (speaking) => set({ speaking }),
  showToast: (message) => set({ toast: { message, id: Date.now() } }),
  hideToast: () => set({ toast: null }),
}))

// ── 화면 알림 ─────────────────────────────
let toastTimer = null
export function notify(message) {
  clearTimeout(toastTimer)
  useUiStore.getState().showToast(message)
  toastTimer = setTimeout(() => useUiStore.getState().hideToast(), 2600)
}

// ── 읽어 주기 ─────────────────────────────
// 마지막 '화면 설명'과 그 시각 (다시 듣기, 화면 제목 대신 읽기 판단용)
let lastScreen = ''
export const spokenAt = { current: 0 }

// 지금 화면의 설명 (각 화면이 useScreenSpeech로 등록해요. 자동 읽기가 꺼져 있어도 등록돼서 '이 화면 듣기'로 바로 들을 수 있어요)
let screenText = ''
export function setScreenText(text) {
  screenText = text
}
export function clearScreenText(text) {
  if (screenText === text) screenText = ''
}

export function speak(text, { screen = false } = {}) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
  if (!text) return
  if (!synth) {
    notify('이 브라우저는 음성 안내를 지원하지 않아요.')
    return
  }
  if (screen) {
    lastScreen = text
    spokenAt.current = Date.now()
  }
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  const key = useSettingsStore.getState().speechRate
  u.rate = SPEECH_RATES.find((r) => r.key === key)?.rate ?? 0.92
  const { setSpeaking } = useUiStore.getState()
  u.onstart = () => setSpeaking(true)
  u.onend = () => setSpeaking(false)
  u.onerror = () => setSpeaking(false)
  synth.speak(u)
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel()
  useUiStore.getState().setSpeaking(false)
}

// 설명을 등록하지 않은 화면: 제목(h1)과 소제목(h2)으로 문장을 만들어요
export function describeDom() {
  const main = document.querySelector('main')
  const clean = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim()
  const h1 = main?.querySelector('h1') ? clean(main.querySelector('h1')) : ''
  const h2 = [...(main?.querySelectorAll('h2') ?? [])].map(clean).filter(Boolean)
  if (!h1 && !h2.length) return ''
  return `${h1 ? `${h1} 화면이에요.` : ''}${h2.length ? ` 이 화면에는 ${h2.join(', ')}이 있어요.` : ''}`.trim()
}

// '이 화면 듣기': 읽는 중이면 멈추고, 아니면 지금 화면을 처음부터 읽어요 (자동 읽기가 꺼져 있어도 돼요)
export function readScreen() {
  if (useUiStore.getState().speaking) return stopSpeaking()
  speak(screenText || describeDom() || lastScreen || '이 화면에 대한 설명이 아직 없어요.', { screen: true })
}

export function replay() {
  speak(screenText || lastScreen || describeDom() || '이 화면에 대한 설명이 아직 없어요.', { screen: true })
}

// 읽어 주기를 끄면 읽던 것도 멈춰요
useSettingsStore.subscribe((s, prev) => {
  if (prev.voiceGuide && !s.voiceGuide) stopSpeaking()
})
