import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fundApi, voiceApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { useAuth } from '../auth/auth'
import { useSettings } from '../context/settings'
import { myApplied, useApplied } from '../lib/benefitApply'
import { useBenefitSuggestions } from '../lib/benefitSuggest'
import { SERVER_GO, VOICE_EXAMPLES, answerLocal, fallbackAnswer } from '../lib/voiceAnswer'
import { useSettingsStore } from '../stores/settingsStore'
import Icon from './ui/Icon'
import { Button, Card, Input, Sheet, Spinner } from './ui/kit'

// 말로 찾기
//  ① 마이크 버튼을 누르고 말하면(또는 적으면) 답을 화면에 보여 주고, 자동 읽기가 켜져 있거나 말로 물었으면 소리로도 알려 줘요.
//  ② 자주 묻는 말은 화면에서 바로 알아듣고(lib/voiceAnswer), 그 밖의 말은 서버(/voice/commands)에 물어봐요.
//  ③ 못 알아들어도 "모르겠어요"로 끝내지 않고 지원금 찾기나 할 수 있는 일을 알려 줘요.
const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

// 마이크가 안 될 때 이유별 안내
const MIC_ERRORS = {
  'not-allowed': '마이크가 막혀 있어요. 주소창 왼쪽의 마이크(또는 자물쇠) 아이콘을 눌러 마이크를 "허용"으로 바꾼 뒤 다시 눌러 주세요.',
  'service-not-allowed': '이 브라우저에서는 말로 찾기를 쓸 수 없어요. 크롬에서 열거나 아래 칸에 적어 주세요.',
  'audio-capture': '마이크를 찾지 못했어요. 마이크가 연결되어 있는지 확인하거나 아래 칸에 적어 주세요.',
  'no-speech': '소리가 들리지 않았어요. 마이크 버튼을 누른 뒤 조금 크게 말씀해 주세요.',
  network: '인터넷이 불안정해 말을 알아듣지 못했어요. 아래 칸에 적어 주세요.',
}

// 읽어 주기가 끝날 때까지 기다리기 (최대 12초)
const afterSpeech = (fn) => {
  const synth = window.speechSynthesis
  const begin = Date.now()
  const tick = () => {
    if (synth && (synth.speaking || synth.pending) && Date.now() - begin < 12000) setTimeout(tick, 250)
    else fn()
  }
  setTimeout(tick, 900)
}

export default function VoiceAsk() {
  const navigate = useNavigate()
  const { isLoggedIn, user } = useAuth()
  const { speak, stopSpeaking, readScreen, voiceGuide } = useSettings()
  const stepFontSize = useSettingsStore((s) => s.stepFontSize)
  const setMode = useSettingsStore((s) => s.setMode)
  const setVoiceGuide = useSettingsStore((s) => s.setVoiceGuide)
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  const suggest = useBenefitSuggestions()
  const applied = myApplied(useApplied((s) => s.items), user?.userId)

  const [open, setOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('') // 말하는 중에 들린 말
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState(null)
  const [micError, setMicError] = useState('')
  const rec = useRef(null)
  const goTimer = useRef(0)

  useEffect(
    () => () => {
      rec.current?.abort?.()
      goTimer.current++
    },
    [],
  )

  const close = () => {
    rec.current?.abort?.()
    goTimer.current++
    setListening(false)
    setOpen(false)
  }

  const go = (to) => {
    if (!to) return
    if (to.startsWith('tel:')) {
      window.location.href = to
      return
    }
    close()
    navigate(to)
  }

  const run = (a, viaVoice) => {
    setAnswer(a)
    if (a.act === 'fontUp') stepFontSize(1)
    if (a.act === 'fontDown') stepFontSize(-1)
    if (a.act === 'senior') setMode('senior')
    if (a.act === 'standard') setMode('standard')
    if (a.act === 'voiceOn') setVoiceGuide(true)
    if (a.act === 'voiceOff') setVoiceGuide(false)
    const talk = a.act === 'voiceOn' || (a.act !== 'voiceOff' && (voiceGuide || viaVoice))
    if (a.act === 'readScreen') {
      close()
      setTimeout(readScreen, 300)
      return
    }
    if (talk) speak(a.speech)
    if (a.auto && a.to) {
      const my = ++goTimer.current
      const move = () => my === goTimer.current && go(a.to)
      if (talk) afterSpeech(move)
      else setTimeout(move, 1500)
    }
  }

  const ask = async (transcript, viaVoice = false) => {
    const t = transcript.trim()
    if (!t) return
    goTimer.current++
    setText(t)
    setMicError('')
    setAnswer(null)
    const ctx = { name: user?.name, loggedIn: isLoggedIn, fund: fund.data ?? null, suggest, applied }
    const local = answerLocal(t, ctx)
    if (local) return run(local, viaVoice)
    if (!isLoggedIn) return run(fallbackAnswer(t), viaVoice)
    setBusy(true)
    try {
      const res = await voiceApi.command(t, 'SENIOR')
      const target = res?.actionable && SERVER_GO[res.intent]
      if (target) run({ speech: res.speech || `${target[1]}로 갈게요.`, to: target[0], go: target[1], auto: true }, viaVoice)
      else run(fallbackAnswer(t), viaVoice)
    } catch {
      run(fallbackAnswer(t), viaVoice)
    } finally {
      setBusy(false)
    }
  }

  // 마이크 결과는 나중에 오니까, 그때의 최신 정보(남은 돈·지원금)로 답하도록 최신 ask를 붙잡아 둬요
  const askRef = useRef(ask)
  useEffect(() => {
    askRef.current = ask
  })

  const listen = () => {
    if (!Recognition) return
    rec.current?.abort?.()
    goTimer.current++
    stopSpeaking() // 읽어 주는 소리가 마이크에 들어가지 않게 먼저 멈춰요
    setAnswer(null)
    setMicError('')
    setHeard('')
    const r = new Recognition()
    r.lang = 'ko-KR'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    let said = ''
    r.onresult = (e) => {
      said = [...e.results].map((x) => x[0].transcript).join('')
      setHeard(said)
    }
    r.onerror = (e) => {
      if (e.error === 'aborted') return
      setMicError(MIC_ERRORS[e.error] ?? '마이크로 듣지 못했어요. 다시 눌러 말하거나 아래 칸에 적어 주세요.')
    }
    r.onend = () => {
      setListening(false)
      if (rec.current !== r) return
      setHeard('')
      if (said.trim()) askRef.current(said, true)
    }
    rec.current = r
    setListening(true)
    // 방금 멈춘 읽어 주기 소리가 끝나도록 잠깐 기다렸다가 들어요
    setTimeout(() => {
      if (rec.current !== r) return
      try {
        r.start()
      } catch {
        setListening(false)
        setMicError('마이크를 켜지 못했어요. 잠시 뒤 다시 눌러 주세요.')
      }
    }, 250)
  }

  const stopListening = () => rec.current?.stop?.()

  const start = async () => {
    setOpen(true)
    setAnswer(null)
    setText('')
    setMicError('')
    if (!Recognition) return
    // 마이크를 이미 허용했으면 바로 듣고, 처음이면 버튼을 눌러 허용하도록 기다려요
    const state = await navigator.permissions?.query?.({ name: 'microphone' }).then(
      (p) => p.state,
      () => 'prompt',
    )
    if (state === 'denied') setMicError(MIC_ERRORS['not-allowed'])
    else if (state === 'granted') listen()
  }

  const status = listening
    ? heard
      ? '듣고 있어요…'
      : '듣고 있어요… 말씀해 주세요'
    : busy
      ? '알아듣는 중이에요'
      : Recognition
        ? '마이크 버튼을 누르고 말해 주세요'
        : '아래 칸에 적어 주세요'

  return (
    <>
      <button
        type="button"
        data-no-speak
        onClick={start}
        className="flex items-center gap-4 rounded-[24px] bg-white p-4 text-left shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)] ring-1 ring-sky-100 transition-transform active:scale-[0.99]"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-brand text-white shadow-[0_6px_14px_rgba(31,99,224,0.3)]">
          <Icon name="mic" size={28} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-t18 font-bold text-ink-strong">말로 찾기</span>
          <span className="truncate text-t15 text-sub">“남은 돈 얼마야?” “대피소 알려줘”</span>
        </span>
        <Icon name="chevronRight" size={22} className="text-sky-400" />
      </button>

      {open && (
        <Sheet title="말로 찾기" onClose={close}>
          <div className="flex flex-col items-center gap-4 pb-2">
            <button
              type="button"
              data-no-speak
              onClick={listening ? stopListening : listen}
              disabled={!Recognition || busy}
              aria-label={listening ? '그만 듣기' : '말하기 시작'}
              className={`relative grid size-24 place-items-center rounded-full text-white transition-transform ${
                listening ? 'scale-105 bg-point' : 'bg-gradient-to-br from-sky-400 to-brand'
              } disabled:opacity-60`}
            >
              {listening && <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-point/40" />}
              {busy ? <Spinner className="size-8" /> : <Icon name="mic" size={40} />}
            </button>
            <p className="text-t17 font-bold text-ink" aria-live="polite">
              {status}
            </p>

            {micError && <p className="w-full rounded-[16px] bg-amber-50 px-4 py-3 text-t15 leading-relaxed text-amber-800">{micError}</p>}
            {(heard || text) && <p className="rounded-[16px] bg-sky-50 px-4 py-2 text-t16 text-brand">“{heard || text}”</p>}
            {answer && (
              <Card className="flex w-full flex-col gap-3 p-4">
                <p className="text-t16 leading-relaxed text-ink" aria-live="polite">
                  {answer.speech}
                </p>
                {answer.to && (
                  <Button onClick={() => go(answer.to)} icon={answer.to.startsWith('tel:') ? 'phone' : 'chevronRight'} className="w-full">
                    {answer.go ?? '바로 가기'}
                  </Button>
                )}
              </Card>
            )}

            <div className="flex w-full flex-wrap justify-center gap-2">
              {VOICE_EXAMPLES.map((x) => (
                <button
                  key={x}
                  type="button"
                  data-no-speak
                  onClick={() => ask(x)}
                  className="rounded-full bg-white px-3.5 py-2 text-t14 font-medium text-sub ring-1 ring-sky-100 hover:text-brand"
                >
                  {x}
                </button>
              ))}
            </div>

            <form
              className="flex w-full gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                ask(text)
              }}
            >
              <Input value={text} onChange={(e) => setText(e.target.value.slice(0, 200))} placeholder="말 대신 적어도 돼요" aria-label="찾을 내용" />
              <Button type="submit" data-no-speak className="shrink-0" disabled={!text.trim() || busy}>
                찾기
              </Button>
            </form>
          </div>
        </Sheet>
      )}
    </>
  )
}
