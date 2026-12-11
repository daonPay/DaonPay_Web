import { incomeLabel, incomeRank, incomeRule, shortRegion } from '../api/labels'
import { manText } from './income'

// 지원금(공공서비스 혜택) 자격 맞춰 보기 — 3값 판정
//
// 개인이 받을 수 있는지 예/아니오로 알려 주는 공개 API는 없어요. (소득·재산 같은 개인 정보는 행정기관만 가져요)
// 그래서 [공개 API의 서비스 조건] + [사용자가 직접 넣은 내 조건]을 맞춰 보고, 셋 중 하나로만 알려 줘요.
//   LIKELY       받을 가능성 높음 : 코드로 된 조건을 모두 충족
//   NEEDS_CHECK  확인 필요        : 내가 넣지 않은 조건이 있거나, 선정기준이 글로만 되어 있음(소득·재산 등)
//   NOT_ELIGIBLE 해당 없음        : 분명히 맞지 않음 (예: 34세까지인데 나는 70세)
// 최종 판정은 담당 기관이 해요. 앱은 후보를 추려서 신청 화면으로 이어 주는 역할이에요.
//
// 조건 평가 규칙 (4차 멘토링 참고자료)
//   - 한 종류 안에서는 OR : 남성·여성 둘 다 표시되어 있으면 둘 중 하나만 맞아도 돼요
//   - 종류끼리는 AND      : 나이 조건과 가구 조건은 둘 다 맞아야 해요
//   - 표시가 하나도 없으면 그 조건은 제한이 없는 걸로 봐요
//
// conditions (서버가 행정안전부 supportConditions 를 정리해서 내려 주는 모양)
//   ageMin, ageMax         : JA0110, JA0111 (대상 연령)
//   genders                : ['MALE'] (JA0101) / ['FEMALE'] (JA0102) / 둘 다 또는 빈 배열이면 제한 없음
//   households             : 가구 조건 코드 ['MULTI_CHILD'(JA0411), 'SINGLE_PARENT'(JA0403), 'SINGLE'(JA0404), ...]
//   incomeLimited          : 중위소득 구간(JA0201~0205) 중 일부만 표시됨 → 소득 확인 필요
//   statuses               : 특정 신분만 (장애인 JA0328, 국가보훈 JA0329, 농업인 JA0313 등) → 확인 필요
//   householderRequired    : 선정기준 글에 '세대주'가 있음 (코드가 없어서 글에서 찾음)
//   textCriteria           : 그 밖에 글로만 된 기준 (예: '재산 기준')
//   region                 : 대상 지역 ('ALL'이면 전국) — 서버 지원사업(SupportProgram.region)
//   maxIncome              : 받을 수 있는 가장 높은 소득 구간 (LOW < LOWER_MIDDLE < MIDDLE < UPPER_MIDDLE < HIGH)
//
// profile (사용자가 넣는 내 조건, 모르면 null)
//   age(숫자), region(시·도), incomeBracket(소득 구간), gender('MALE'|'FEMALE'), householder, hasChildren, livesAlone (true/false)

export const MATCH = {
  LIKELY: { label: '받을 가능성 높음', tone: 'ok', icon: 'check', order: 0 },
  NEEDS_CHECK: { label: '확인 필요', tone: 'warn', icon: 'help', order: 1 },
  NOT_ELIGIBLE: { label: '해당 없음', tone: 'gray', icon: 'x', order: 2 },
}

const HOUSEHOLD = {
  MULTI_CHILD: { label: '자녀가 많은 집', needs: 'hasChildren' },
  SINGLE_PARENT: { label: '엄마나 아빠, 또는 할머니·할아버지 혼자 아이를 키우는 집', needs: 'hasChildren' },
  SINGLE: { label: '혼자 사는 분', needs: 'livesAlone' },
}

export function evaluate(profile = {}, c = {}) {
  const ok = [] // 맞는 조건
  const missing = [] // 확인이 필요한 조건
  const fail = [] // 맞지 않는 조건
  const has = (v) => v !== null && v !== undefined && v !== ''

  // 나이
  if (has(c.ageMin) || has(c.ageMax)) {
    const range = has(c.ageMin) && has(c.ageMax) ? `만 ${c.ageMin}~${c.ageMax}세` : has(c.ageMin) ? `만 ${c.ageMin}세 이상` : `만 ${c.ageMax}세 이하`
    if (!has(profile.age)) missing.push(`나이 (${range})`)
    else if ((has(c.ageMin) && profile.age < c.ageMin) || (has(c.ageMax) && profile.age > c.ageMax)) fail.push(`나이가 맞지 않아요 (${range})`)
    else ok.push(`나이가 맞아요 (${range})`)
  }

  // 지역 (서버와 같은 규칙: 전국이거나 내 지역과 같아야 해요)
  if (c.region && c.region !== 'ALL') {
    const label = shortRegion(c.region)
    if (!profile.region) missing.push(`사는 곳 (${label}만)`)
    else if (profile.region !== c.region) fail.push(`${label}에 사는 분만 받을 수 있어요`)
    else ok.push(`사는 곳이 맞아요 (${label})`)
  }
  // 시·군·구 (앱 지역 지원금처럼 한 시·군·구만 받는 경우)
  if (c.district) {
    if (!profile.district) missing.push(`사는 시·군·구 (${c.district}만)`)
    else if (profile.district !== c.district) fail.push(`${c.district}에 사는 분만 받을 수 있어요`)
    else ok.push(`사는 시·군·구가 맞아요 (${c.district})`)
  }

  // 소득 구간 (서버와 같은 규칙: 내 구간이 사업의 최대 구간 이하)
  if (c.maxIncome) {
    const label = incomeRule(c.maxIncome)
    if (!profile.incomeBracket) missing.push(`집안 형편 (${label})`)
    else if (incomeRank(profile.incomeBracket) > incomeRank(c.maxIncome)) fail.push(`집안 형편이 맞지 않아요 (${label})`)
    else ok.push(`집안 형편이 맞아요 (${label})`)
  }

  // 성별 (둘 다 표시 = 제한 없음)
  const g = (c.genders ?? []).filter(Boolean)
  if (g.length === 1) {
    const label = g[0] === 'MALE' ? '남성' : '여성'
    if (!profile.gender) missing.push(`성별 (${label}만)`)
    else if (profile.gender !== g[0]) fail.push(`${label}만 받을 수 있어요`)
    else ok.push(`성별이 맞아요 (${label})`)
  }

  // 가구 조건 (한 종류 안에서는 OR: 하나라도 맞으면 돼요)
  const hs = (c.households ?? []).filter((k) => HOUSEHOLD[k])
  if (hs.length) {
    const labels = hs.map((k) => HOUSEHOLD[k].label).join(' 또는 ')
    const answers = hs.map((k) => profile[HOUSEHOLD[k].needs])
    if (answers.some((a) => a === true)) {
      // 자녀가 있다고 해도 '다자녀'·'한부모' 여부까지는 몰라서, 혼자 사는 가구만 바로 맞다고 봐요
      if (hs.some((k) => k === 'SINGLE' && profile.livesAlone === true)) ok.push(`함께 사는 가족 조건이 맞아요 (${labels})`)
      else missing.push(`함께 사는 가족 (${labels})`)
    } else if (answers.every((a) => a === false)) fail.push(`함께 사는 가족 조건이 맞지 않아요 (${labels})`)
    else missing.push(`함께 사는 가족 (${labels})`)
  }

  // 세대주 (코드가 없고 선정기준 글에만 있어요)
  if (c.householderRequired) {
    if (profile.householder === false) missing.push('집 대표만 받을 수 있을 수도 있어요')
    else if (profile.householder === true) ok.push('집 대표예요')
    else missing.push('집 대표인지')
  }

  // 소득·신분·그 밖의 글 기준은 앱에서 알 수 없어요
  // 자녀 수 (앱은 자녀가 있는지만 알아요)
  if (c.minChildren > 0) {
    const label = `자녀 ${c.minChildren}명 이상`
    if (profile.hasChildren === false) fail.push(`자녀가 있는 집만 받을 수 있어요 (${label})`)
    else if (profile.hasChildren === true && c.minChildren === 1) ok.push(`자녀 조건이 맞아요 (${label})`)
    else missing.push(`자녀 수 (${label})`)
  }
  if (c.incomeLimited) missing.push('버는 돈 기준')
  for (const s of c.statuses ?? []) missing.push(s)
  for (const t of c.textCriteria ?? []) missing.push(t)

  const result = fail.length ? 'NOT_ELIGIBLE' : missing.length ? 'NEEDS_CHECK' : 'LIKELY'
  return { result, ok, missing, fail }
}

// 서버가 판정까지 해 주면 그걸 쓰고, 없으면 앱에서 맞춰 봐요
export function judge(profile, item) {
  if (item?.match && MATCH[item.match]) {
    return { result: item.match, ok: item.reasons ?? [], missing: item.missing ?? [], fail: item.failed ?? [] }
  }
  return evaluate(profile, item?.conditions)
}

// ── 상세 조건 표 ─────────────────────────────
// 지원금 상세에서 조건마다 한 줄씩: 무슨 조건 · 기준 · 내 정보 · 결과
//   status: 'ok'(맞아요) | 'fail'(안 맞아요) | 'missing'(내 정보가 없거나 앱이 알 수 없어요)
// 판정 규칙은 evaluate()와 같아요. 화면에 표로 보여 주려고 조건별로 나눠 돌려줘요.
const GENDER = { MALE: '남성', FEMALE: '여성' }
const ageRule = (c) =>
  c.ageMin != null && c.ageMax != null ? `만 ${c.ageMin}~${c.ageMax}세` : c.ageMin != null ? `만 ${c.ageMin}세 이상` : `만 ${c.ageMax}세 이하`

export function conditionRows(profile = {}, c = {}) {
  const rows = []
  const has = (v) => v !== null && v !== undefined && v !== ''
  const row = (key, label, rule, mine, status) => rows.push({ key, label, rule, mine: has(mine) ? mine : '모름', status })

  if (has(c.ageMin) || has(c.ageMax)) {
    const out = has(profile.age) && ((has(c.ageMin) && profile.age < c.ageMin) || (has(c.ageMax) && profile.age > c.ageMax))
    row('age', '나이', ageRule(c), has(profile.age) ? `만 ${profile.age}세` : null, !has(profile.age) ? 'missing' : out ? 'fail' : 'ok')
  }
  if (c.region) {
    const all = c.region === 'ALL'
    row(
      'region',
      '사는 곳',
      all ? '전국 어디나' : `${shortRegion(c.region)}만`,
      profile.region ? shortRegion(profile.region) : null,
      all ? 'ok' : !profile.region ? 'missing' : profile.region === c.region ? 'ok' : 'fail',
    )
  }
  if (c.district) {
    row('district', '사는 시·군·구', `${c.district}만`, profile.district, !profile.district ? 'missing' : profile.district === c.district ? 'ok' : 'fail')
  }
  if (c.maxIncome) {
    row(
      'income',
      '집안 형편',
      incomeRule(c.maxIncome),
      profile.incomeBracket ? (profile.monthlyIncome != null ? `한 달 ${manText(profile.monthlyIncome)} (${incomeLabel(profile.incomeBracket)})` : incomeLabel(profile.incomeBracket)) : null,
      !profile.incomeBracket ? 'missing' : incomeRank(profile.incomeBracket) > incomeRank(c.maxIncome) ? 'fail' : 'ok',
    )
  }
  const g = (c.genders ?? []).filter(Boolean)
  if (g.length === 1) {
    row('gender', '성별', `${GENDER[g[0]]}만`, GENDER[profile.gender], !profile.gender ? 'missing' : profile.gender === g[0] ? 'ok' : 'fail')
  }
  const hs = (c.households ?? []).filter((k) => HOUSEHOLD[k])
  if (hs.length) {
    const answers = hs.map((k) => profile[HOUSEHOLD[k].needs])
    const ok = hs.some((k) => k === 'SINGLE' && profile.livesAlone === true)
    row(
      'household',
      '함께 사는 가족',
      hs.map((k) => HOUSEHOLD[k].label).join(' 또는 '),
      profile.livesAlone === true ? '혼자 살아요' : profile.hasChildren === true ? '자녀가 있어요' : answers.every((a) => a === false) ? '해당 없음' : null,
      ok ? 'ok' : answers.length && answers.every((a) => a === false) ? 'fail' : 'missing',
    )
  }
  if (c.householderRequired) {
    row('householder', '집 대표', '집 대표(주민등록에 올라 있는 대표)', profile.householder === true ? '집 대표예요' : profile.householder === false ? '집 대표가 아니에요' : null, profile.householder === true ? 'ok' : 'missing')
  }
  if (c.minChildren > 0) {
    row(
      'children',
      '자녀',
      `자녀 ${c.minChildren}명 이상`,
      profile.hasChildren === true ? '자녀가 있어요' : profile.hasChildren === false ? '자녀가 없어요' : null,
      profile.hasChildren === false ? 'fail' : profile.hasChildren === true && c.minChildren === 1 ? 'ok' : 'missing',
    )
  }
  if (c.incomeLimited) row('incomeLimited', '버는 돈', '정해진 금액보다 적게 버는 집', null, 'missing')
  for (const s of c.statuses ?? []) row(`status-${s}`, '받는 분', s, null, 'missing')
  for (const t of c.textCriteria ?? []) row(`text-${t}`, '그 밖의 기준', t, null, 'missing')
  return rows
}

// 이미 받은 지원금인지 (받은 내역의 지원금 이름과 지원사업 이름을 띄어쓰기 빼고 비교해요)
// 서버가 받은 내역에 지원사업 번호(programId)를 주면 그걸 먼저 써요.
const norm = (s) => String(s ?? '').replace(/\s+/g, '')
export function findReceived(grants = [], program) {
  if (!program) return null
  return (
    grants.find((g) => g.programId != null && String(g.programId) === String(program.serviceId)) ??
    grants.find((g) => norm(g.programName) && norm(g.programName) === norm(program.serviceName)) ??
    null
  )
}
