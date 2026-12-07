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

// Chrome 음성 읽기에서 자주 생기는 문제를 막아요
//  ① cancel() 바로 뒤에 speak()하면 새 문장이 소리 없이 버려질 때가 있어요 → 잠깐 뒤에 말해요
//  ② 읽는 문장(utterance)을 아무도 붙잡지 않으면 중간에 사라져 onend가 안 와요 → 붙잡아 둬요
//  ③ 긴 글은 15초쯤에서 끊겨요 → 문장 단위로 나눠 차례로 읽어요
//  ④ 목소리를 정하지 않으면 영어 목소리로 한글을 건너뛸 때가 있어요 → 한국어 목소리를 골라요
//  ⑤ 탭을 오갔다 오면 '일시정지' 상태로 멈춰 있을 때가 있어요 → resume()
//  ⑥ 페이지를 막 열었을 때(사용자가 아직 아무것도 누르지 않음)는 브라우저가 소리를 막아요(not-allowed)
//     → 처음 누를 때 다시 읽어요
let koVoice = null
function pickVoice() {
  const voices = window.speechSynthesis?.getVoices?.() ?? []
  koVoice = voices.find((v) => v.lang === 'ko-KR' && v.localService) ?? voices.find((v) => /^ko/i.test(v.lang)) ?? null
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice()
  window.speechSynthesis.addEventListener?.('voiceschanged', pickVoice)
}

let session = 0 // 새로 읽기 시작할 때마다 올려서, 예전 문장의 onend/onerror가 상태를 흐트러뜨리지 않게 해요
const holding = [] // ② 읽는 중인 문장을 붙잡아 둬요
let blockedText = null // ⑥ 막혀서 못 읽은 글

const chunksOf = (text) =>
  String(text)
    .replace(/\s+/g, ' ')
    .split(/(?<=[.?!。])\s+|(?<=요\.)\s*/)
    .map((t) => t.trim())
    .filter(Boolean)
    .reduce((acc, t) => {
      // 너무 짧은 조각은 앞 조각에 붙여요 (끊김을 줄여요)
      if (acc.length && (acc[acc.length - 1] + ' ' + t).length < 70) acc[acc.length - 1] += ' ' + t
      else acc.push(t)
      return acc
    }, [])

export function speak(text, { screen = false, retried = false } = {}) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
  if (!text) return
  if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') {
    notify('이 브라우저는 음성 안내를 지원하지 않아요.')
    return
  }
  if (screen) {
    lastScreen = text
    spokenAt.current = Date.now()
  }
  const my = ++session
  const { setSpeaking } = useUiStore.getState()
  const wasBusy = synth.speaking || synth.pending
  synth.cancel()
  holding.length = 0
  if (!koVoice) pickVoice()

  const parts = chunksOf(text)
  const key = useSettingsStore.getState().speechRate
  const rate = SPEECH_RATES.find((r) => r.key === key)?.rate ?? 0.92

  const start = () => {
    if (my !== session) return
    synth.resume() // ⑤
    parts.forEach((part, i) => {
      if (my !== session) return // 앞 조각이 막혀 그만 읽기로 했으면 더 넣지 않아요
      const u = new SpeechSynthesisUtterance(part)
      u.lang = 'ko-KR'
      if (koVoice && !retried) u.voice = koVoice // ④ (다시 읽을 때는 브라우저 기본 목소리)
      u.rate = rate
      if (i === 0) u.onstart = () => {
        started = true
        if (my === session) setSpeaking(true)
      }
      if (i === parts.length - 1) u.onend = () => my === session && setSpeaking(false)
      u.onerror = (e) => {
        started = true // 오류라도 반응은 있었어요 (⑦ 확인 안 해도 돼요)
        if (my !== session) return
        if (e.error === 'interrupted' || e.error === 'canceled') return
        setSpeaking(false)
        if (e.error === 'not-allowed') {
          blockedText = { text, screen } // ⑥ 처음 누를 때 다시 읽어요
          session++ // 남은 조각도 막혀 있으니 그만 읽어요
          synth.cancel()
          return
        }
        console.warn('[음성 안내] 읽지 못했어요:', e.error)
        session++ // 남은 조각은 그만 읽어요 (알림도 한 번만)
        synth.cancel()
        notify('소리로 읽지 못했어요. 컴퓨터 소리와 한국어 음성이 켜져 있는지 확인해 주세요.')
      }
      holding.push(u) // ②
      synth.speak(u)
    })
    // 한국어 목소리가 하나도 없으면 알려 줘요 (영어 목소리로는 한글을 못 읽어요)
    if (!koVoice && (synth.getVoices?.() ?? []).length > 0) notify('이 컴퓨터에 한국어 음성이 없어요. 시스템 설정에서 한국어 음성을 추가해 주세요.')
  }
  // ① 방금 읽던 게 있었다면 잠깐 쉬었다가 말해요
  let started = false
  if (wasBusy) setTimeout(start, 80)
  else start()
  // ⑦ 크롬 음성이 멈춰 있으면 speak()를 해도 아무 일도 안 일어나요(시작도, 오류도 없음)
  //    → 2.5초 안에 시작하지 않으면 한 번 풀어 주고(cancel·resume) 기본 목소리로 다시 읽어요. 그래도 안 되면 알려 줘요.
  setTimeout(() => {
    if (started || my !== session || synth.speaking) return // 이미 소리가 나고 있으면 다시 읽지 않아요 (같은 말 반복 방지)
    if (!retried) {
      synth.cancel()
      synth.resume()
      speak(text, { screen, retried: true })
      return
    }
    setSpeaking(false)
    notify('소리가 나지 않아요. 크롬 탭의 소리가 꺼져 있지 않은지 보고, 페이지를 새로 고치거나 크롬을 다시 켜 주세요.')
  }, 2500)
}

// ⑥ 페이지를 열자마자 자동 읽기가 막혔으면, 처음 화면을 누를 때 다시 읽어요
if (typeof window !== 'undefined') {
  const retry = () => {
    if (!blockedText) return
    const { text, screen } = blockedText
    blockedText = null
    speak(text, { screen })
  }
  window.addEventListener('pointerdown', retry, true)
  window.addEventListener('keydown', retry, true)
}

export function stopSpeaking() {
  session++
  holding.length = 0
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
  // 읽는 중이면 멈춰요. 화면 표시(speaking)가 실제와 어긋나 있어도 브라우저 상태를 같이 봐요
  if (useUiStore.getState().speaking && window.speechSynthesis?.speaking) return stopSpeaking()
  speak(screenText || describeDom() || lastScreen || '이 화면에 대한 설명이 아직 없어요.', { screen: true })
}

export function replay() {
  speak(screenText || lastScreen || describeDom() || '이 화면에 대한 설명이 아직 없어요.', { screen: true })
}

// 읽어 주기를 끄면 읽던 것도 멈춰요
useSettingsStore.subscribe((s, prev) => {
  if (prev.voiceGuide && !s.voiceGuide) stopSpeaking()
})
