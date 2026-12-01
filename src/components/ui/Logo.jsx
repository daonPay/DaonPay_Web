import emblemUrl from '../../assets/daon-emblem.png'
import wordmarkUrl from '../../assets/figma/wordmark.png'

// 다온페이 D 엠블럼 (Figma 컴포넌트 '로고')
export function Emblem({ width = 82, className = '' }) {
  return (
    <img
      src={emblemUrl}
      alt=""
      aria-hidden="true"
      style={{ width }}
      className={`h-auto select-none ${className}`}
      draggable="false"
    />
  )
}

// 엠블럼 + '다온페이' 워드마크 (Figma 컴포넌트 'Frame 128', 131.7 × 46)
export default function Logo({ className = '' }) {
  return (
    <span className={`relative block h-[46px] w-[132px] shrink-0 ${className}`} role="img" aria-label="다온페이">
      <img
        src={emblemUrl}
        alt=""
        draggable="false"
        className="absolute top-[10.27px] left-[8.04px] h-[25.46px] w-[35.89px] object-cover select-none"
      />
      <img
        src={wordmarkUrl}
        alt=""
        draggable="false"
        className="absolute top-[12.95px] left-[48.23px] h-[20.1px] w-[75.92px] select-none"
      />
    </span>
  )
}
