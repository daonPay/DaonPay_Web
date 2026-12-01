import { useMemo } from 'react'
import qrcode from '../lib/qrcode'

// 글자(주소 등)를 QR 그림으로 그려요.
export default function QrImage({ value, label = 'QR 코드', className = '' }) {
  const svg = useMemo(() => {
    if (!value) return ''
    const q = qrcode(0, 'M')
    q.addData(value)
    q.make()
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })
  }, [value])
  return <div className={`[&>svg]:size-full ${className}`} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
}
