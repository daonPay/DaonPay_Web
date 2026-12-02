import { FONT_SIZES, MODES, useSettings } from '../context/settings'
import Icon from './ui/Icon'

// 홈 맨 위 '보기 도우미' (고령층 UI/UX)
// 설정 화면까지 찾아 들어가지 않아도 홈에서 바로: 이 화면 듣기 · 자동으로 읽어 주기 · 글자 크기 · 선명한 화면 · 화면 바꾸기
//  - 이 화면 듣기: 한 번 누르면 지금 화면을 처음부터 읽어 줘요. 읽는 중에 누르면 멈춰요. (자동 읽기를 안 켜도 돼요)
//  - 자동으로 읽어 주기: 화면이 바뀔 때마다, 버튼을 누를 때마다 읽어 줘요.
//  - 글자 크기: 5단계. 지금 몇 단계인지 점으로 보여 주고, 바꾸면 바뀐 크기를 소리로도 알려 줘요.
export default function AccessBar({ big = false }) {
  const {
    voiceGuide,
    setVoiceGuide,
    fontSize,
    stepFontSize,
    highContrast,
    setHighContrast,
    mode,
    setMode,
    notify,
    speak,
    speaking,
    readScreen,
  } = useSettings()
  const idx = Math.max(0, FONT_SIZES.findIndex((f) => f.key === fontSize))
  const other = mode === 'senior' ? 'standard' : 'senior'

  // 바뀐 걸 글로도, (읽어 주기 중이면) 소리로도 알려요
  const tell = (msg) => (voiceGuide ? speak(msg) : notify(msg))

  const toggleVoice = () => {
    const on = !voiceGuide
    setVoiceGuide(on)
    if (on) speak('자동으로 읽어 주기를 켰어요. 화면이 바뀌거나 버튼을 누르면 읽어 드릴게요.')
    else notify('자동으로 읽어 주기를 껐어요.')
  }
  const changeSize = (d) => {
    const next = stepFontSize(d)
    tell(`글자 크기 ${josaLabel(next.label)}`)
  }

  const h = big ? 'min-h-16 text-t18' : 'min-h-12 text-t14'
  const box = `flex items-center justify-center gap-1.5 rounded-[16px] px-3 font-bold whitespace-nowrap transition-colors ${h}`
  const plain = 'bg-white text-ink ring-1 ring-sky-100'

  const listen = (
    <button
      type="button"
      data-no-speak
      onClick={readScreen}
      aria-label={speaking ? '읽기 멈추기' : '이 화면 소리로 듣기'}
      className={`${box} ${big ? 'col-span-2 min-h-18 text-t22' : 'grow'} ${
        speaking ? 'bg-point text-white' : 'bg-gradient-to-r from-brand to-sky-500 text-white shadow-[0_6px_16px_rgba(31,99,224,0.25)]'
      }`}
    >
      <Icon name={speaking ? 'x' : 'volume'} size={big ? 30 : 20} strokeWidth={2.2} />
      {speaking ? '읽기 멈추기' : '이 화면 듣기'}
    </button>
  )

  const auto = (
    <button
      type="button"
      role="switch"
      aria-checked={voiceGuide}
      aria-label="자동으로 읽어 주기"
      data-no-speak
      onClick={toggleVoice}
      className={`${box} ${big ? 'col-span-2 justify-between px-5' : 'grow'} ${voiceGuide ? 'bg-brand-soft text-brand ring-1 ring-sky-200' : plain}`}
    >
      <span className="flex items-center gap-1.5">
        <Icon name="refresh" size={big ? 24 : 18} />
        {big ? '자동으로 읽어 주기' : '자동 읽기'}
      </span>
      <Switch on={voiceGuide} big={big} />
    </button>
  )

  const size = (
    <div
      role="group"
      aria-label={`글자 크기, 지금 ${FONT_SIZES[idx].label}`}
      className={`flex items-center gap-1 rounded-[16px] bg-white p-1 ring-1 ring-sky-100 ${big ? 'col-span-2 min-h-18' : 'min-h-12 min-w-[9.5rem] grow'}`}
    >
      <button
        type="button"
        onClick={() => changeSize(-1)}
        disabled={idx === 0}
        aria-label="글자 작게"
        data-no-speak
        className={`grid h-full shrink-0 place-items-center rounded-[12px] bg-sky-50 font-bold text-ink disabled:opacity-30 ${big ? 'min-h-16 w-18 text-t20' : 'min-h-10 w-11 text-t14'}`}
      >
        <span>
          가<span className="text-[0.7em]">−</span>
        </span>
      </button>
      <span className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-hidden="true">
        {big && <span className="text-t16 font-bold whitespace-nowrap text-ink">{FONT_SIZES[idx].label}</span>}
        <span className="flex items-center gap-1">
          {FONT_SIZES.map((f, i) => (
            <span
              key={f.key}
              className={`rounded-full transition-colors ${i <= idx ? 'bg-brand' : 'bg-sky-100'} ${big ? 'size-3' : 'size-2'}`}
            />
          ))}
        </span>
      </span>
      <button
        type="button"
        onClick={() => changeSize(1)}
        disabled={idx === FONT_SIZES.length - 1}
        aria-label="글자 크게"
        data-no-speak
        className={`grid h-full shrink-0 place-items-center rounded-[12px] bg-sky-50 font-bold text-ink disabled:opacity-30 ${big ? 'min-h-16 w-18 text-t28' : 'min-h-10 w-11 text-t18'}`}
      >
        <span>
          가<span className="text-[0.6em]">+</span>
        </span>
      </button>
    </div>
  )

  const contrast = (
    <button
      type="button"
      role="switch"
      aria-checked={highContrast}
      data-no-speak
      onClick={() => {
        setHighContrast(!highContrast)
        tell(highContrast ? '선명한 화면을 껐어요.' : '선명한 화면을 켰어요. 글자와 테두리가 더 진해져요.')
      }}
      className={`${box} ${big ? '' : 'grow'} ${highContrast ? 'bg-ink-strong text-white' : plain}`}
    >
      <Icon name="sun" size={big ? 24 : 18} />
      {highContrast ? '선명하게 켜짐' : '선명하게'}
    </button>
  )

  const modeBtn = (
    <button
      type="button"
      onClick={() => {
        setMode(other)
        notify(`${MODES[other].label}으로 바꿨어요.`)
      }}
      className={`${box} ${big ? '' : 'grow'} bg-white text-brand ring-1 ring-sky-100`}
    >
      <Icon name="home" size={big ? 24 : 18} />
      {MODES[other].label}
    </button>
  )

  // 쉬운 화면(big): 한 줄에 하나씩 크게, 맨 아래 줄만 둘
  if (big)
    return (
      <section className="grid grid-cols-2 gap-2" aria-label="보기 도우미">
        {listen}
        {auto}
        {size}
        {contrast}
        {modeBtn}
      </section>
    )

  // 기본 화면: 두 줄로 작게
  return (
    // 글자를 키우면 칸이 모자라니 자연스럽게 다음 줄로 넘어가게(flex-wrap) 해요
    <section className="flex flex-col gap-2" aria-label="보기 도우미">
      <div className="flex flex-wrap gap-2">
        {listen}
        {auto}
      </div>
      <div className="flex flex-wrap gap-2">
        {size}
        {contrast}
        {modeBtn}
      </div>
    </section>
  )
}

function Switch({ on, big }) {
  return (
    <span
      aria-hidden="true"
      className={`relative shrink-0 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-toggle-off'} ${big ? 'h-8 w-14' : 'h-5 w-9'}`}
    >
      <span
        className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-all ${big ? 'size-6' : 'size-4'} ${
          on ? (big ? 'left-7' : 'left-4.5') : 'left-0.5'
        }`}
      />
    </span>
  )
}

// '크게' → '크게로', '보통' → '보통으로'
const josaLabel = (label) => {
  const code = label.charCodeAt(label.length - 1) - 0xac00
  const batchim = code >= 0 && code % 28 !== 0 && code % 28 !== 8
  return `${label}${batchim ? '으로' : '로'} 바꿨어요.`
}
