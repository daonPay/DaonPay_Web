import { useState } from 'react'
import { MODES, useSettings } from '../context/settings'
import Icon from './ui/Icon'

// 처음 들어왔을 때 한 번: 어떤 화면이 편한지 고르기
// 쉬운 화면을 고르면 "소리로 읽어 드릴까요?"도 이어서 물어봐요.
export default function ModePicker() {
  const { setMode, setVoiceGuide, speak } = useSettings()
  const [askVoice, setAskVoice] = useState(false)

  if (askVoice)
    return (
      <Overlay>
        <span className="grid size-20 place-items-center rounded-full bg-sky-50 text-brand">
          <Icon name="volume" size={44} />
        </span>
        <h1 className="text-center text-t28 leading-snug font-bold text-ink-strong">
          화면을 소리로
          <br />
          읽어 드릴까요?
        </h1>
        <p className="text-center text-t17 text-sub">화면에 나온 내용과 누른 버튼을 읽어 드려요. 나중에 홈에서 끌 수 있어요.</p>
        <div className="flex w-full flex-col gap-3">
          <BigButton
            primary
            icon="volume"
            onClick={() => {
              setVoiceGuide(true)
              setMode('senior')
              speak('좋아요. 앞으로 화면을 읽어 드릴게요.')
            }}
          >
            네, 읽어 주세요
          </BigButton>
          <BigButton icon="x" onClick={() => setMode('senior')}>
            아니요, 괜찮아요
          </BigButton>
        </div>
      </Overlay>
    )

  return (
    <Overlay>
      <h1 className="text-center text-t28 leading-snug font-bold text-ink-strong">
        어떤 화면이
        <br />
        편하세요?
      </h1>
      <div className="flex w-full flex-col gap-3">
        <Choice
          primary
          title={MODES.senior.label}
          desc={MODES.senior.desc}
          preview={
            <span className="flex flex-col items-center gap-1">
              <span className="text-t28 leading-none font-bold">가</span>
              <span className="grid grid-cols-2 gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="size-5 rounded-[6px] bg-white/80" />
                ))}
              </span>
            </span>
          }
          onClick={() => setAskVoice(true)}
        />
        <Choice
          title={MODES.standard.label}
          desc={MODES.standard.desc}
          preview={
            <span className="flex flex-col items-center gap-1">
              <span className="text-t17 leading-none font-bold">가</span>
              <span className="flex flex-col gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-1.5 w-9 rounded-full bg-sky-200" />
                ))}
              </span>
            </span>
          }
          onClick={() => setMode('standard')}
        />
      </div>
      <p className="text-center text-t15 text-sub">홈 화면의 ‘화면 바꾸기’로 언제든 바꿀 수 있어요.</p>
    </Overlay>
  )
}

function Overlay({ children }) {
  return (
    <div className="fixed inset-0 z-[70] flex justify-center bg-page" role="dialog" aria-modal="true" aria-label="화면 고르기">
      <div className="flex w-full max-w-[480px] flex-col items-center justify-center gap-6 overflow-y-auto px-6 py-10">{children}</div>
    </div>
  )
}

function Choice({ primary, title, desc, preview, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-4 rounded-[24px] p-5 text-left transition-transform active:scale-[0.98] ${
        primary ? 'bg-brand text-white shadow-[0_10px_28px_rgba(31,99,224,0.3)]' : 'bg-white text-ink ring-2 ring-sky-100'
      }`}
    >
      <span className={`grid size-20 shrink-0 place-items-center rounded-[18px] ${primary ? 'bg-white/15' : 'bg-sky-50 text-ink'}`}>{preview}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-t24 font-bold">{title}</span>
        <span className={`text-t16 leading-snug ${primary ? 'text-white/90' : 'text-sub'}`}>{desc}</span>
      </span>
      <Icon name="chevronRight" size={28} />
    </button>
  )
}

function BigButton({ primary, icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-18 items-center justify-center gap-2 rounded-[20px] px-5 py-5 text-t22 font-bold ${
        primary ? 'bg-brand text-white' : 'bg-white text-ink ring-2 ring-sky-100'
      }`}
    >
      <Icon name={icon} size={28} />
      {children}
    </button>
  )
}
