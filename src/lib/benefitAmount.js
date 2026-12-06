// 예상 지원금
// 서버 지원사업에는 아직 금액 칸이 없어요. 그래서
//   ① 서버가 expectedAmount(원) · amountText(글)를 주면 그걸 쓰고
//   ② 서버에 등록된 공식 지원사업은 2026년 공식 기준으로 내 상황(혼자 사는지·집안 형편)에 맞춰 계산하고
//   ③ 그 밖에는 설명 글에 적힌 금액(예: "30만 원", "300,000원")을 찾아 보여 줘요.
// 실제 금액은 주는 곳의 심사로 정해져요. 화면에는 늘 '예상'이라고 적어요.
// 기준(2026년)
//   긴급복지 생계지원: 가구원 수별 월 지원액, 최대 6회 (보건복지부 2026 긴급복지지원사업 안내, 지자체 안내 공통)
//   재난적의료비: 본인부담 의료비의 50~80%, 연간 최대 5천만 원 (국민건강보험공단 안내)
//   긴급돌봄: 돈이 아닌 돌봄 서비스, 월 최대 72시간·30일 안 (보건복지부)
//   풍수해·지진재해보험: 보험료의 55~100% 지원 (행정안전부)

export const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`
// 큰 금액은 '만 원'으로 읽기 쉽게
export const manwon = (n) => {
  if (n >= 100_000_000) return `${(n / 100_000_000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억 원`
  if (n >= 10_000) {
    const man = Math.floor(n / 10_000)
    const rest = Math.round((n % 10_000) / 1000)
    return `${man.toLocaleString('ko-KR')}만${rest ? ` ${rest}천` : ''} 원`
  }
  return `${n.toLocaleString('ko-KR')}원`
}

// 긴급복지 생계지원 (2026년, 월)
const LIVING = [783_000, 1_286_600, 1_644_000, 1_994_600, 2_324_400, 2_636_700]
const livingFor = (n) => (n <= LIVING.length ? LIVING[n - 1] : LIVING[5] + (n - 6) * 301_000)

const RULES = [
  {
    test: /긴급복지/,
    calc: (p) => {
      const alone = p.livesAlone === true
      return {
        kind: 'cash',
        amount: livingFor(1),
        main: alone ? `월 ${manwon(livingFor(1))}` : `월 ${manwon(livingFor(1))}부터`,
        sub: alone ? '혼자 사는 집 기준 · 최대 6번까지 받을 수 있어요' : `가족 수에 따라 늘어요 (4명이면 월 ${manwon(livingFor(4))}) · 최대 6번`,
        basis: '긴급복지 생계지원 2026년 기준 (보건복지부)',
      }
    },
  },
  {
    test: /재난적\s*의료비/,
    calc: (p) => {
      const rate = p.incomeBracket === 'LOW' ? '80%' : p.incomeBracket === 'LOWER_MIDDLE' ? '70%' : null
      return {
        kind: 'rate',
        amount: null,
        main: rate ? `병원비의 최대 ${rate}` : '병원비의 50~80%',
        sub: '1년에 최대 5,000만 원까지 · 형편에 따라 비율이 달라요',
        basis: '재난적의료비 지원 2026년 기준 (국민건강보험공단)',
      }
    },
  },
  {
    test: /긴급\s*돌봄/,
    calc: () => ({
      kind: 'service',
      amount: null,
      main: '돌봄 서비스 월 최대 72시간',
      sub: '돈 대신 요양보호사가 집으로 와요 · 30일 안에 이용 · 형편에 따라 본인 부담이 달라요',
      basis: '긴급돌봄 지원사업 (보건복지부)',
    }),
  },
  {
    test: /풍수해|지진재해보험/,
    calc: (p) => ({
      kind: 'rate',
      amount: null,
      main: p.incomeBracket === 'LOW' ? '보험료의 최대 100%' : '보험료의 55~100%',
      sub: '주택(80㎡)은 1년에 2~3만 원 내고, 피해가 나면 최대 1억 300만 원까지 보상받아요',
      basis: '풍수해·지진재해보험 (행정안전부)',
    }),
  },
]

// 글에 적힌 금액 찾기: "30만 원", "300,000원", "1,000만원", "최대 50만원"
function fromText(text) {
  if (!text) return null
  const m = String(text).match(/(최대\s*)?(\d[\d,]*)\s*(만|억)?\s*원/)
  if (!m) return null
  let n = Number(m[2].replace(/,/g, ''))
  if (m[3] === '만') n *= 10_000
  if (m[3] === '억') n *= 100_000_000
  if (!n || n < 1000) return null
  return { kind: 'cash', amount: n, main: `${m[1] ? '최대 ' : ''}${manwon(n)}`, sub: '지원금 안내 글에 적힌 금액이에요', basis: '지원금 안내 글' }
}

// it: toBenefit 모양, profile: 내 정보 → { kind, amount, main, sub, basis } | null
export function expectedOf(it, profile = {}) {
  if (!it) return null
  if (it.expectedAmount > 0) return { kind: 'cash', amount: it.expectedAmount, main: manwon(it.expectedAmount), sub: it.amountText ?? '', basis: '지원금을 주는 곳' }
  if (it.amountText) return { kind: 'text', amount: null, main: it.amountText, sub: '', basis: '지원금을 주는 곳' }
  const name = `${it.serviceName ?? ''}`
  const rule = RULES.find((r) => r.test.test(name))
  if (rule) return rule.calc(profile)
  return (
    fromText([it.summary, it.purpose, it.content, it.criteria].filter(Boolean).join(' ')) ?? {
      kind: 'unknown',
      amount: null,
      main: '신청 후 정해져요',
      sub: '이 지원금은 금액이 미리 정해져 있지 않아요. 주는 곳에서 심사한 뒤 알려 줘요.',
      basis: '지원금 안내에 금액이 없어요',
    }
  )
}

// 여러 지원금의 현금 예상 합계 (돈으로 주는 것만)
export const cashTotal = (list) => list.reduce((sum, e) => sum + (e?.kind === 'cash' && e.amount ? e.amount : 0), 0)

// 읽어 주기용 한 문장
export const amountSentence = (e, long = false) =>
  !e ? '' : e.kind === 'unknown' ? '금액은 신청한 뒤 주는 곳에서 정해요.' : `예상 지원금은 ${e.main}이에요.${long && e.sub ? ` ${e.sub}` : ''}`
