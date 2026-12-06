// 월 소득(숫자) → 서버의 소득 구간(IncomeBracket)
// 서버는 가입할 때 소득 구간(LOW ~ HIGH)을 받아요. 사용자는 '한 달 소득'과 '가구원 수'만 적고,
// 앱이 2026년 기준 중위소득과 비교해 구간을 정해 같이 보내요.
// 2026년 기준 중위소득 (보건복지부 고시, 원/월)
export const MEDIAN_2026 = [2_564_238, 4_199_292, 5_359_036, 6_494_738, 7_556_719, 8_555_952, 9_515_150]
export const medianOf = (size) => MEDIAN_2026[Math.min(Math.max(size, 1), 7) - 1]

// 기준 중위소득 대비 비율로 나눠요. 서버 지원사업의 기준과 맞췄어요
//   긴급복지(중위 75% 이하) = LOWER_MIDDLE, 재난적의료비(100% 이하) = MIDDLE
const CUTS = [
  [50, 'LOW'], // 기초생활·차상위 수준
  [75, 'LOWER_MIDDLE'],
  [100, 'MIDDLE'],
  [150, 'UPPER_MIDDLE'],
]

// monthly: 원, size: 가구원 수 → { bracket, percent } | null
export function bracketFromIncome(monthly, size) {
  if (monthly == null || monthly === '' || !size) return null
  const n = Number(monthly)
  if (!Number.isFinite(n) || n < 0) return null
  const median = medianOf(size)
  const percent = Math.round((n / median) * 100) // 화면에 보여 줄 대략의 비율
  // 서버(IncomeBracket.fromMonthlyIncome)와 똑같이 '원' 단위로 비교해요 (경계에서 둘이 다르게 나오지 않게)
  const bracket = CUTS.find(([p]) => n <= Math.floor((median * p) / 100))?.[1] ?? 'HIGH'
  return { bracket, percent }
}

// "150만 원"처럼
export const manText = (won) => (won == null ? '' : `${Math.round(won / 10_000).toLocaleString('ko-KR')}만 원`)
