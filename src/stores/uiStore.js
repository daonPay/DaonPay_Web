import { create } from 'zustand'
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
  u.rate = 0.92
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

export function replay() {
  speak(lastScreen || '이 화면에 대한 설명이 아직 없어요.', { screen: true })
}

// 읽어 주기를 끄면 읽던 것도 멈춰요
useSettingsStore.subscribe((s, prev) => {
  if (prev.voiceGuide && !s.voiceGuide) stopSpeaking()
})
