import { useEffect } from 'react'
import { FONT_SIZES } from '../config/display'
import { useSettingsStore } from '../stores/settingsStore'
import { speak } from '../stores/uiStore'

// 보기 설정을 화면에 적용하는 곳 (상태는 stores/settingsStore.js의 Zustand 스토어에 있어요)
// 예전에는 여기서 Context로 상태를 나눠 줬는데, 이제는 상태를 갖지 않고 '적용'만 해요.
//  - 글자 크기 → 문서 전체 글자 크기(--app-font-size)
//  - 화면 모드 → <html data-mode="senior|standard">
//  - 선명한 화면 → <html data-contrast="high">
//  - 읽어 주기가 켜져 있으면, 누른 버튼의 이름도 짧게 읽어 줘요 (숫자판, 탭, 메뉴 등)
export default function SettingsProvider({ children }) {
  const fontSize = useSettingsStore((s) => s.fontSize)
  const mode = useSettingsStore((s) => s.mode)
  const voiceGuide = useSettingsStore((s) => s.voiceGuide)
  const highContrast = useSettingsStore((s) => s.highContrast)

  useEffect(() => {
    const px = FONT_SIZES.find((f) => f.key === fontSize)?.px ?? 16
    document.documentElement.style.setProperty('--app-font-size', `${px}px`)
  }, [fontSize])

  useEffect(() => {
    document.documentElement.dataset.mode = mode ?? 'standard'
  }, [mode])

  // 선명한 화면: <html data-contrast="high"> → index.css에서 흐린 글자·선을 진하게 바꿔요
  useEffect(() => {
    if (highContrast) document.documentElement.dataset.contrast = 'high'
    else delete document.documentElement.dataset.contrast
  }, [highContrast])

  useEffect(() => {
    if (!voiceGuide) return undefined
    const onClick = (e) => {
      const el = e.target.closest?.('button, a, [role="tab"], [role="radio"], [role="switch"]')
      if (!el || el.dataset.noSpeak !== undefined) return
      // 다른 화면으로 넘어가는 링크는 이름을 읽지 않아요. 넘어간 화면이 곧 '○○ 화면이에요'로 소개하니까,
      // 여기서도 읽으면 '로그인, 로그인 화면이에요'처럼 같은 말을 두 번 하게 돼요. (전화 걸기 · 새 창 링크는 그대로 읽어요)
      if (el.tagName === 'A') {
        const href = el.getAttribute('href') || ''
        const goesToScreen = href.startsWith('/') && el.target !== '_blank'
        if (goesToScreen && new URL(href, location.href).pathname !== location.pathname) return
      }
      const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()
      if (label && label.length <= 30) speak(label)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [voiceGuide])

  return children
}
