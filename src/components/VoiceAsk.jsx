import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { voiceApi } from '../api/endpoints'
import { useAuth } from '../auth/auth'
import { useSettings } from '../context/settings'
import Icon from './ui/Icon'
import { Button, Card, Input, Sheet, Spinner } from './ui/kit'

// 말로 찾기: "내 주변 대피소 알려줘" → 서버(/voice/commands)가 뜻을 풀어 주면 그 화면으로 이동해요.
const GO = {
  NEARBY_SHELTERS: '/shelters',
  AVAILABLE_PLACES: '/places',
  SHOW_QR: '/qr',
  USAGE_HISTORY: '/my',
}
const EXAMPLES = ['내 주변 대피소 알려줘', '어디서 쓸 수 있어?', '결제 QR 보여줘']

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

export default function VoiceAsk() {
  const navigate = useNavigate()
  const { requireAuth } = useAuth()
  const { speak } = useSettings()
  const [open, setOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState(null)
  const rec = useRef(null)

  useEffect(() => () => rec.current?.abort?.(), [])

  const ask = async (transcript) => {
    const t = transcript.trim()
    if (!t) return
    setText(t)
    setBusy(true)
    setAnswer(null)
    try {
      const res = await voiceApi.command(t, 'SENIOR')
      setAnswer(res)
      if (res.speech) speak(res.speech)
      if (res.actionable && GO[res.intent]) {
        setTimeout(() => {
          setOpen(false)
          navigate(GO[res.intent])
        }, 1400)
      }
    } catch (e) {
      setAnswer({ speech: e.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const listen = () => {
    if (!Recognition) return
    const r = new Recognition()
    r.lang = 'ko-KR'
    r.interimResults = false
    r.onresult = (e) => ask(e.results[0][0].transcript)
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    setListening(true)
    setAnswer(null)
    r.start()
  }

  const start = () =>
    requireAuth(() => {
      setOpen(true)
      setAnswer(null)
      setText('')
      if (Recognition) setTimeout(listen, 200)
    }, '말로 찾기를 쓰려면 로그인이 필요해요.')

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="flex items-center gap-4 rounded-[24px] bg-white p-4 text-left shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)] ring-1 ring-sky-100 transition-transform active:scale-[0.99]"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-brand text-white shadow-[0_6px_14px_rgba(31,99,224,0.3)]">
          <Icon name="mic" size={28} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-t18 font-bold text-ink-strong">말로 찾기</span>
          <span className="truncate text-t15 text-sub">“내 주변 대피소 알려줘”</span>
        </span>
        <Icon name="chevronRight" size={22} className="text-sky-400" />
      </button>

      {open && (
        <Sheet title="말로 찾기" onClose={() => setOpen(false)}>
          <div className="flex flex-col items-center gap-4 pb-2">
            <button
              type="button"
              onClick={listen}
              disabled={!Recognition || listening || busy}
              aria-label="말하기 시작"
              className={`relative grid size-24 place-items-center rounded-full text-white transition-transform ${
                listening ? 'scale-105 bg-point' : 'bg-gradient-to-br from-sky-400 to-brand'
              } disabled:opacity-90`}
            >
              {listening && <span className="absolute inset-0 animate-ping rounded-full bg-point/40" />}
              {busy ? <Spinner className="size-8" /> : <Icon name="mic" size={40} />}
            </button>
            <p className="text-t17 font-bold text-ink">
              {listening ? '듣고 있어요… 말씀해 주세요' : busy ? '알아듣는 중이에요' : Recognition ? '버튼을 누르고 말해 주세요' : '아래에 적어 주세요'}
            </p>

            {text && <p className="rounded-[16px] bg-sky-50 px-4 py-2 text-t16 text-brand">“{text}”</p>}
            {answer && (
              <Card className={`w-full p-4 text-t16 ${answer.error ? 'text-danger' : 'text-ink'}`}>{answer.speech || '무슨 말인지 잘 모르겠어요. 다시 말해 주세요.'}</Card>
            )}

            <div className="flex w-full flex-wrap justify-center gap-2">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" onClick={() => ask(x)} className="rounded-full bg-white px-3.5 py-2 text-t14 font-medium text-sub ring-1 ring-sky-100 hover:text-brand">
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
              <Button type="submit" className="shrink-0" disabled={!text.trim() || busy}>
                찾기
              </Button>
            </form>
          </div>
        </Sheet>
      )}
    </>
  )
}
