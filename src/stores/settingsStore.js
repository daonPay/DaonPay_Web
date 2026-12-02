import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEFAULT_FONT_SIZE, FONT_SIZES, MODES } from '../config/display'

// 보기 설정 (클라이언트 전역 상태 → Zustand + persist로 기기에 저장)
//   fontSize: 글자 크기, voiceGuide: 화면 읽어 주기, mode: 'senior'(쉬운 화면) | 'standard'(기본 화면) | null(아직 안 고름)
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
    (set) => ({
      fontSize: FONT_SIZES.some((f) => f.key === oldFont) ? oldFont : DEFAULT_FONT_SIZE,
      voiceGuide: legacy('daonpay.voiceGuide') === 'on',
      mode: MODES[oldMode] ? oldMode : null,

      setFontSize: (fontSize) => set({ fontSize }),
      setVoiceGuide: (voiceGuide) => set({ voiceGuide }),
      // 모드를 바꾸면 그 모드에 맞는 글자 크기도 함께 바꿔요
      setMode: (mode) => MODES[mode] && set({ mode, fontSize: MODES[mode].fontSize }),
    }),
    {
      name: 'daonpay.settings',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ fontSize, voiceGuide, mode }) => ({ fontSize, voiceGuide, mode }),
    },
  ),
)
