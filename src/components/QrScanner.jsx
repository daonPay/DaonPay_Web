import { useEffect, useRef, useState } from 'react'
import { Detector, canScan } from '../lib/scan'
import Icon from './ui/Icon'

// 카메라로 QR 읽기 (지원하는 브라우저: 안드로이드 크롬, PC 크롬 등)
// 아이폰 사파리는 지원하지 않아서, 그때는 휴대폰 기본 카메라 앱으로 찍으라고 안내해요.
export default function QrScanner({ onResult, className = '' }) {
  const video = useRef(null)
  const [error, setError] = useState('')
  const done = useRef(false)

  useEffect(() => {
    if (!canScan) return undefined
    let stream
    let timer
    let alive = true
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        if (!alive) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        const v = video.current
        v.srcObject = s
        v.play().catch(() => {})
        const det = new Detector({ formats: ['qr_code'] })
        timer = setInterval(async () => {
          if (done.current || v.readyState < 2) return
          try {
            const codes = await det.detect(v)
            if (codes[0]?.rawValue) {
              done.current = true
              onResult(codes[0].rawValue)
            }
          } catch {
            /* 다음 장면에서 다시 */
          }
        }, 300)
      })
      .catch(() => setError('카메라를 켤 수 없어요. 브라우저에서 카메라 권한을 허용해 주세요.'))
    return () => {
      alive = false
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onResult])

  if (!canScan || error)
    return (
      <div className={`flex flex-col items-center justify-center gap-3 rounded-[24px] bg-sky-50 p-6 text-center ${className}`}>
        <Icon name="qr" size={40} className="text-sky-400" />
        <p className="text-t16 font-bold text-ink">{error || '휴대폰 기본 카메라로 가게 QR을 찍어 주세요'}</p>
        <p className="text-t14 text-sub">{error ? '' : '이 브라우저는 화면 안에서 QR 찍기를 지원하지 않아요. 기본 카메라로 찍으면 결제 화면이 바로 열려요.'}</p>
      </div>
    )

  return (
    <div className={`relative overflow-hidden rounded-[24px] bg-ink-strong ${className}`}>
      <video ref={video} muted playsInline className="size-full object-cover" />
      {/* 가운데 네모 안내 */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <div className="relative size-[62%] max-w-[260px] rounded-[24px] shadow-[0_0_0_9999px_rgba(10,20,40,0.45)]">
          {['top-0 left-0 border-t-4 border-l-4 rounded-tl-[24px]', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-[24px]', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-[24px]', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-[24px]'].map((c) => (
            <span key={c} className={`absolute size-10 border-sky-400 ${c}`} />
          ))}
        </div>
      </div>
      <p className="absolute inset-x-0 bottom-4 text-center text-t15 font-bold text-white">가게 화면의 QR을 네모 안에 맞춰 주세요</p>
    </div>
  )
}
