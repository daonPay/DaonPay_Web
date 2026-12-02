import { FONT_SIZES, MODES, useSettings } from '../context/settings'
import Icon from './ui/Icon'

// 메인 화면에 두는 접근성 막대: 화면 읽어 주기 · 글자 크기 · 화면 바꾸기
// 설정 화면까지 찾아 들어가지 않아도 홈에서 바로 바꿀 수 있어요. (4차 멘토링 피드백)
export default function AccessBar({ big = false }) {
  const { voiceGuide, setVoiceGuide, fontSize, setFontSize, mode, setMode, notify, speak } = useSettings()
  const idx = Math.max(0, FONT_SIZES.findIndex((f) => f.key === fontSize))
  const other = mode === 'senior' ? 'standard' : 'senior'

  const h = big ? 'min-h-16 text-t18' : 'min-h-12 text-t14'
  const box = `flex flex-1 items-center justify-center gap-1.5 rounded-[16px] px-2 font-bold whitespace-nowrap transition-colors ${h}`

  const toggleVoice = () => {
    const on = !voiceGuide
    setVoiceGuide(on)
    if (on) speak('화면 읽어 주기를 켰어요. 화면에 나온 내용을 읽어 드릴게요.')
    else notify('화면 읽어 주기를 껐어요.')
  }
  const changeSize = (d) => {
    const next = FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, idx + d))]
    setFontSize(next.key)
    notify(`글자 크기: ${next.label}`)
  }

  return (
    // 쉬운 화면(big): 읽어 주기를 한 줄 전체로, 아래 줄에 글자 크기 · 화면 바꾸기
    <div className={big ? 'grid grid-cols-2 gap-2' : 'flex items-stretch gap-2'} role="group" aria-label="보기 도우미">
      <button
        type="button"
        role="switch"
        aria-checked={voiceGuide}
        data-no-speak
        onClick={toggleVoice}
        className={`${box} ${big ? 'col-span-2' : ''} ${voiceGuide ? 'bg-brand text-white' : 'bg-white text-ink ring-1 ring-sky-100'}`}
      >
        <Icon name="volume" size={big ? 26 : 20} />
        {voiceGuide ? (big ? '화면 읽어 주기 켜짐' : '읽어 주기 켜짐') : big ? '화면 읽어 주기' : '읽어 주기'}
      </button>

      <div className={`flex items-center justify-center gap-1 rounded-[16px] bg-white p-1 whitespace-nowrap ring-1 ring-sky-100 ${big ? 'min-h-16' : 'min-h-12'}`} role="group" aria-label="글자 크기">
        <button
          type="button"
          onClick={() => changeSize(-1)}
          disabled={idx === 0}
          aria-label="글자 작게"
          className={`flex h-full flex-1 items-center justify-center rounded-[12px] px-2.5 font-bold whitespace-nowrap text-ink disabled:opacity-30 ${big ? 'text-t18' : 'text-t14'}`}
        >
          가<span className="text-[0.7em]">−</span>
        </button>
        <span className="h-6 w-px bg-sky-100" aria-hidden="true" />
        <button
          type="button"
          onClick={() => changeSize(1)}
          disabled={idx === FONT_SIZES.length - 1}
          aria-label="글자 크게"
          className={`flex h-full flex-1 items-center justify-center rounded-[12px] px-2.5 font-bold whitespace-nowrap text-ink disabled:opacity-30 ${big ? 'text-t24' : 'text-t18'}`}
        >
          가<span className="text-[0.6em]">+</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setMode(other)
          notify(`${MODES[other].label}으로 바꿨어요.`)
        }}
        className={`${box} bg-white text-brand ring-1 ring-sky-100`}
      >
        <Icon name="refresh" size={big ? 22 : 18} />
        {MODES[other].label}
      </button>
    </div>
  )
}
