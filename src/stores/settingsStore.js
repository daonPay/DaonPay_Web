import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEFAULT_FONT_SIZE, FONT_SIZES, MODES, SPEECH_RATES } from '../config/display'

// 보기 설정 (클라이언트 전역 상태 → Zustand + persist로 기기에 저장)
//   fontSize: 글자 크기, voiceGuide: 화면 자동으로 읽어 주기, mode: 'senior'(쉬운 화면) | 'standard'(기본 화면) | null(아직 안 고름)
//   speechRate: 읽는 빠르기, highContrast: 선명한 화면(글자·테두리를 더 진하게)
// 예전에는 Context + useState + localStorage를 직접 다뤘어요. 이제 저장·불러오기는 persist가 맡아요.

// 예전 버전에서 따로 저장하던 값을 처음 한 번 이어받아요
const legacy = (k) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const oldFont = legacy('daonpay.fontSize')
const oldMode = legacy('daonpay.mode')

export const useSettingsStore = create(
  persist(
    (set, get) => ({
      fontSize: FONT_SIZES.some((f) => f.key === oldFont) ? oldFont : DEFAULT_FONT_SIZE,
      voiceGuide: legacy('daonpay.voiceGuide') === 'on',
      mode: MODES[oldMode] ? oldMode : null,
      speechRate: 'normal',
      highContrast: false,

      setFontSize: (fontSize) => FONT_SIZES.some((f) => f.key === fontSize) && set({ fontSize }),
      // 글자 크기 한 단계 키우기(+1) / 줄이기(-1). 바뀐 단계를 돌려줘요 (끝이면 그대로)
      stepFontSize: (d) => {
        const i = Math.max(0, FONT_SIZES.findIndex((f) => f.key === get().fontSize))
        const next = FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, i + d))]
        set({ fontSize: next.key })
        return next
      },
      setVoiceGuide: (voiceGuide) => set({ voiceGuide }),
      setSpeechRate: (speechRate) => SPEECH_RATES.some((r) => r.key === speechRate) && set({ speechRate }),
      setHighContrast: (highContrast) => set({ highContrast }),
      // 모드를 바꾸면 그 모드에 맞는 글자 크기 · 읽는 빠르기도 함께 바꿔요
      setMode: (mode) => MODES[mode] && set({ mode, fontSize: MODES[mode].fontSize, speechRate: MODES[mode].speechRate }),
    }),
    {
      name: 'daonpay.settings',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ fontSize, voiceGuide, mode, speechRate, highContrast }) => ({ fontSize, voiceGuide, mode, speechRate, highContrast }),
    },
  ),
)
