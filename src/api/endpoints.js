import { syncFundLog } from '../lib/fundLog'
import { http } from './client'
import { FEATURES } from '../config/features'
import { useBenefitProfile } from '../lib/benefitProfile'
import { localProgram, localProgramsFor } from '../lib/localPrograms'

// 서버에 아직 없는 API는 부르지 않고 바로 '없음(404)'으로 끝내요 (브라우저 콘솔에 빨간 오류가 안 남게). config/features.js에서 켜요
const notReady = () => Promise.reject(Object.assign(new Error('서버에 아직 없는 기능이에요.'), { status: 404 }))

// ─────────────────────────────────────────────
// DaonPay_Server (main 브랜치) 에 실제로 있는 API
// 명세: 서버 레포의 daonPaySwagger.yaml / GitHub Pages 스웨거 화면
// ─────────────────────────────────────────────

export const userApi = {
  // { email, password(8자 이상), name } → { userId, email, name, role }
  signup: (body) => http.post('/users/signup', body, { auth: false }),
  // { email, password } → { accessToken, userId, name, role }   (테스트 계정은 email 자리에 'test')
  login: (body) => http.post('/users/login', body, { auth: false }),
  // 내 가입 정보 → { userId, email, name, role, age, region, district, incomeBracket, monthlyIncome, householdSize, gender, householdHead, childrenCount }
  me: () => (FEATURES.userMe ? http.get('/users/me') : notReady()),
  // 내 가입 정보 바꾸기 { age?, region?, district?, incomeBracket? } — 바꾼 시·군·구로 재난 알림·지역 지급 대상이 바뀌어요
  updateMe: (body) => (FEATURES.userMe ? http.patch('/users/me', body) : notReady()),
  // 월 소득 기준 안내 → { profileComplete, incomeBracket, bracketLabel, medianIncomeGuide, basicLivelihoodIncomePotential,
  //   emergencyWelfareIncomePotential, temporaryDisasterSupportIncomePotential, guidance: [] }
  incomeAssessment: () => (FEATURES.userMe ? http.get('/users/me/income-assessment') : notReady()),
}

export const fundApi = {
  // → { userId, totalGranted, balance, noWallet }
  // 아직 지원금을 한 번도 받지 않은 사람은 서버가 404(SUPPORT_FUND_001)를 줘요. 화면에서는 0원으로 보여 줘요.
  me: () =>
    http
      .get('/support-funds/me')
      .catch((e) => {
        if (e.status === 404) return { totalGranted: 0, balance: 0, noWallet: true }
        throw e
      })
      .then((f) => {
        syncFundLog(f) // 잔액이 바뀐 만큼 지원금 내역에 남겨요
        return f
      }),
  // 거래 내역 (스웨거 /wallets/me/transactions, 서버 구현 전) → { content: [{ transactionId, transactionType, amount, balanceAfter, createdAt }], ... }
  // transactionType: SUPPORT_PAYMENT(지원금 받음) | PAYMENT(사용) | REFUND | ADJUSTMENT
  // 받은 지원금 건별 정보 (서버 구현 전, 요청서 참고)
  // → [{ grantId, amount, programName, disasterType, organization, expiresAt, memo, grantedAt }]
  grants: () => (FEATURES.fundGrants ? http.get('/support-funds/me/grants') : notReady()),
  transactions: ({ type, page = 0, size = 50 } = {}) =>
    FEATURES.fundTransactions ? http.get('/wallets/me/transactions', { query: { transactionType: type, page, size } }) : notReady(),
}

export const qrApi = {
  // 결제용 QR 발급 → { qrToken, expiresAt, ttlSeconds }  (가게 단말기가 이 QR을 찍어 결제해요)
  issue: () => http.post('/qr'),
}

export const placeApi = {
  // { category: SHELTER|MERCHANT|PHARMACY|ETC, region(시도 또는 시군구), keyword, productName, status, page, size }
  // → { content: [{ placeId, placeName, category, sido, sigungu, address, status, isActive, products: [{ productId, productName }] }], ... }
  list: (query) => http.get('/places', { query }),
  get: (id) => http.get(`/places/${id}`),
}

export const mapApi = {
  // 내 위치 근처 등록 장소를 가까운 순으로 → [{ placeId, name, category, address, latitude, longitude, distanceMeters, source, available }]
  // ※ 스웨거에만 있고 서버 코드는 아직이에요. 없으면 화면이 주소로 위치를 찾아 대신 보여 줘요.
  search: ({ latitude, longitude, radiusMeters, category }) =>
    FEATURES.mapSearch ? http.get('/map/places/search', { query: { latitude, longitude, radiusMeters, category } }) : notReady(),
}

export const whitelistApi = {
  // 지금 쓸 수 있는(운영 중) 곳 { region, page, size }
  // → { content: [{ placeId, name, type, typeLabel, region, address }], ... }
  list: (query) => http.get('/whitelists', { query }),
}

export const voiceApi = {
  // { transcript, audience: CHILD_TEEN|ADULT|SENIOR } → { intent, speech, actionable }
  command: (transcript, audience = 'SENIOR') => http.post('/voice/commands', { transcript, audience }),
}

// ── 관리자 전용 (ADMIN 계정으로 로그인해야 해요) ──
export const adminApi = {
  // 사용처
  createPlace: (body) => http.post('/places', body), // { placeName, category, sido, sigungu, address, productNames: [] }
  setPlaceStatus: (id, status) => http.patch(`/places/${id}/status`, { status }), // OPEN | SUSPENDED | CLOSED
  addProduct: (id, productName) => http.post(`/places/${id}/products`, { productName }),
  removeProduct: (id, productId) => http.del(`/places/${id}/products/${productId}`),
  statusHistory: (id) => http.get(`/whitelists/${id}/status-history`), // [{ historyId, previousStatus, changedStatus, changedAt }]
  // AI(규칙 기반) 사용처 변경 제안 — 만들기만 하고, 승인해야 실제 상태가 바뀌어요
  createProposals: (region, disasterSituation) => http.post('/admin/whitelist-proposals', { region, disasterSituation }),
  proposals: (status) => http.get('/admin/whitelist-proposals', { query: { status } }), // PENDING | APPROVED | REJECTED
  proposalAudits: (id) => http.get(`/admin/whitelist-proposals/${id}/audits`),
  reviewProposal: (id, approved, comment) => http.patch(`/admin/whitelist-proposals/${id}/review`, { approved, comment }),
  // 지원금 지급
  grant: (userId, amount) => http.post(`/support-funds/${userId}/grants`, { amount }), // → { userId, totalGranted, balance }
  // 가게 단말기
  registerTerminal: (name, placeId) => http.post('/terminals', { name, placeId }), // → { id, terminalCode, secret(한 번만 보여 줌), ... }
  terminals: () => http.get('/terminals'),
  setTerminalStatus: (id, status) => http.patch(`/terminals/${id}/status`, { status }), // ACTIVE | INACTIVE | BLOCKED
}

// ── 가게 단말기 (사람 로그인 대신 단말기 코드·비밀키로 인증) ──
const terminalHeaders = ({ code, secret }) => ({ 'X-Terminal-Code': code, 'X-Terminal-Secret': secret })
// 자동 운영: 정부 공공데이터를 서버가 정해진 시간마다 받아 와서 사용처·대피소·재난·지원금을 채워요 (요청서: docs/자동운영API_요청서.md)
// job: PLACES(상가정보 → 약국·편의점·마트) | SHELTERS(민방위 대피시설) | DISASTERS(긴급재난문자 → 사용처 제안) | PROGRAMS(공공서비스 혜택 → 지원금)
//      | SATELLITE(위성 영상 → 불탄 지역 감지 → 그 지역 회원에게 지역 지급. autoApply가 꺼져 있으면 지급 대기)
export const automationApi = {
  jobs: () => http.get('/admin/automation'), // [{ job, enabled, schedule, regions, autoApply, lastRunAt, lastResult, lastError, totalManaged }]
  update: (job, body) => http.patch(`/admin/automation/${job}`, body), // { enabled?, regions?, autoApply?, amountPerPerson?, minRiskLevel? } (SATELLITE의 regions는 '경상북도 의성군'처럼 시·군·구까지)
  run: (job) => http.post(`/admin/automation/${job}/run`), // → 실행 뒤 작업 상태 { lastRunAt, lastResult: { added }, lastError, ... }
  logs: (job, page = 0, size = 10) => http.get(`/admin/automation/${job}/logs`, { query: { page, size } }),
  alerts: (page = 0, size = 10) => http.get('/admin/disaster-alerts', { query: { page, size } }), // 감지한 재난문자와 자동 조치
  collectAlerts: () => http.post('/admin/disaster-alerts/collect'), // 지금 재난문자 받아 오기 → { added }
}

// 지역 지급: 재난이 난 시·군·구에 산다고 가입한 회원 모두에게 지원금을 한꺼번에 보내요 (요청서: docs/지역지급API_요청서.md)
//   위성 자동 감지(자동 운영 SATELLITE)가 만들거나, 관리자가 AI 위성 분석 결과를 보고 직접 만들어요.
//   status: PENDING(지급 대기) | PAID(지급 완료) | REJECTED(반려)
export const areaGrantApi = {
  // 몇 명이 받게 되는지 미리 보기 → { region, district, targetCount }
  preview: (region, district) => http.get('/admin/area-grants/preview', { query: { region, district } }),
  // { region, district, disasterType, amountPerPerson, programName?, source: 'SATELLITE'|'MANUAL', burnRatio?, burnedAreaHa?, sampleId? }
  // 관리자가 직접 만든 것(MANUAL)은 바로 지급해요 → { areaGrantId, status, targetCount, paidCount, totalAmount, ... }
  create: (body) => http.post('/admin/area-grants', body),
  list: (status) => http.get('/admin/area-grants', { query: { status } }),
  // 지급 대기를 승인하면 그때 회원들에게 지급해요
  review: (id, approved, comment) => http.patch(`/admin/area-grants/${id}/review`, { approved, comment }),
}

// AI 분석 (Spring이 내부 FastAPI 모델로 넘겨요. 프론트는 Spring만 불러요)
//   피해 등급 판별(XGBoost): POST /ai/damage/analyze (JSON)
//   위성사진 변화 감지: POST /ai/damage/risk/analyze (multipart, 신고 항목 + photos 정확히 2장: 재난 전, 재난 후)
//     → { risk_level: HIGH|MEDIUM|LOW, notification_recommended, message, notifications_created, ... }
//     위험하면 서버가 그 시·도 회원에게 위험 안내 알림을 만들어요.
export const aiApi = {
  damage: (body) => http.post('/ai/damage/analyze', body),
  satellite: (body, before, after) => {
    const form = new FormData()
    const fields = { floodHeightCm: 0, estimatedDamageAmount: 0, homeUninhabitable: false, urgentEvacuation: false, incomeEligible: false, duplicateSupport: false, ...body }
    Object.entries(fields).forEach(([k, v]) => v !== null && v !== undefined && v !== '' && form.append(k, String(v)))
    form.append('photos', before)
    form.append('photos', after)
    return http.post('/ai/damage/risk/analyze', form)
  },
}

export const terminalApi = {
  authenticate: (code, secret) => http.post('/terminals/authenticate', { terminalCode: code, secret }, { auth: false }),
  // 손님 QR로 결제 → 승인되면 서버가 그 금액만큼 손님 지원금에서 빼요.
  // → { requestId, approved, result, message, purchaseAmount, remainingBalance, verifiedAt }
  //   result: APPROVED | QR_NOT_FOUND | QR_EXPIRED | QR_ALREADY_USED | QR_REVOKED | PLACE_UNAVAILABLE | INSUFFICIENT_BALANCE
  verify: (cred, requestId, qrToken, purchaseAmount) =>
    http.post('/qr/verify', { requestId, qrToken, purchaseAmount }, { auth: false, headers: terminalHeaders(cred) }),
  verification: (cred, requestId) => http.get(`/qr/verifications/${requestId}`, { auth: false, headers: terminalHeaders(cred) }),
}

// ── 토스식 결제 (가게가 QR을 띄우고 손님이 찍어서 결제) ──
// ※ 아직 서버에 없어요. 백엔드 요청서: docs/결제API_요청서.md
//   서버가 없으면(404) 단말기는 '임시 QR'(사용처·금액만 담은 주소)을 띄우고, 손님 화면은 결제 직전까지만 보여 줘요.
export const paymentApi = {
  // 단말기: 결제 요청 만들기 → { requestCode, amount, placeId, placeName, status, expiresAt }
  createRequest: (cred, amount) => http.post('/payment-requests', { amount }, { auth: false, headers: terminalHeaders(cred) }),
  // 단말기: 손님이 결제했는지 확인 → { requestCode, status: PENDING|PAID|CANCELED|EXPIRED, paidAt, paymentId }
  requestStatus: (cred, code) => http.get(`/payment-requests/${code}/status`, { auth: false, headers: terminalHeaders(cred) }),
  cancelRequest: (cred, code) => http.post(`/payment-requests/${code}/cancel`, undefined, { auth: false, headers: terminalHeaders(cred) }),
  // 손님: 결제 요청 보기 → { requestCode, amount, placeId, placeName, category, status, expiresAt }
  getRequest: (code) => http.get(`/payment-requests/${code}`),
  // 손님: 결제하기 → { paymentId, amount, placeName, balanceAfter, paidAt }
  pay: (code) => http.post(`/payment-requests/${code}/pay`),
}

// ─────────────────────────────────────────────
// 아직 서버에 없는 API (스웨거 명세만 있음) — config/features.js 에서 켜요
// ─────────────────────────────────────────────

export const disasterApi = {
  list: (query) => http.get('/disasters', { query }),
  get: (id) => http.get(`/disasters/${id}`),
}

// 받을 수 있는 지원금 — 서버 지원사업 API (/api/support-programs)
// 서버 응답 { id, name, region('ALL'=전국), minAge, maxAge, maxIncomeBracket, description, eligibleTarget, applicationConditions, contact,
//   genderRequirement(ANY|FEMALE|MALE), householdHeadRequired, minChildren }을 화면에서 쓰는 모양으로 바꿔요.
// 서버에 나중에 생길 항목(target, content, applyMethod, documents, contact, onlineUrl, deadline, agency, supportType)은 그대로 넘겨요.
const NO_LIMIT_AGE = 120
// 서버 지원사업 글(applicationConditions) 끝의 '공식 안내: https://…' 주소는 따로 꺼내 '신청하러 가기' 버튼에 써요
const URL_RE = /https?:\/\/[^\s)]+/
export function toBenefit(p) {
  if (!p) return p
  const guideUrl = p.applicationConditions?.match(URL_RE)?.[0]
  const criteriaText = p.applicationConditions?.replace(/\s*(공식 안내:\s*)?https?:\/\/[^\s)]+/g, '').trim()
  return {
    ...p,
    serviceId: String(p.id),
    serviceName: p.name,
    summary: p.summary ?? p.description,
    purpose: p.description,
    target: p.target ?? p.eligibleTarget, // 누가 받나요
    criteria: p.criteria ?? criteriaText, // 뽑는 기준 (서버 글, 주소는 빼고)
    onlineUrl: p.onlineUrl ?? guideUrl,
    agency: p.agency ?? (p.region === 'ALL' ? '전국' : p.region),
    conditions: {
      ageMin: p.minAge > 0 ? p.minAge : null,
      ageMax: p.maxAge > 0 && p.maxAge < NO_LIMIT_AGE ? p.maxAge : null,
      maxIncome: p.maxIncomeBracket && p.maxIncomeBracket !== 'HIGH' ? p.maxIncomeBracket : null,
      region: p.region,
      genders: p.genderRequirement === 'FEMALE' || p.genderRequirement === 'MALE' ? [p.genderRequirement] : undefined,
      householderRequired: p.householdHeadRequired || undefined,
      minChildren: p.minChildren > 0 ? p.minChildren : undefined,
      ...(p.conditions ?? {}),
    },
  }
}
const list = (r) => (Array.isArray(r) ? r : (r?.content ?? [])).map(toBenefit)
// 앱이 직접 여는 지역 지원금(lib/localPrograms)을 서버 목록 뒤에 붙여요. 검색어가 있으면 이름·설명에서 찾아요.
const withLocal = (items, { region, keyword } = {}) => {
  const k = String(keyword ?? '').trim()
  const extra = localProgramsFor(region)
    .filter((p) => !k || `${p.name} ${p.description}`.includes(k))
    .map(toBenefit)
  return [...items.filter((x) => !extra.some((e) => e.serviceId === x.serviceId)), ...extra]
}
export const benefitApi = {
  list: (query) => http.get('/support-programs', { query }).then((r) => withLocal(list(r), query)), // ?region=&keyword=
  get: (id) => (localProgram(id) ? Promise.resolve(toBenefit(localProgram(id))) : http.get(`/support-programs/${encodeURIComponent(id)}`).then(toBenefit)),
  // 회원가입 때 넣은 나이·사는 곳·소득 구간 기준으로 서버가 고른 사업 (로그인 필요)
  //   앱 지역 지원금은 내 시·군·구까지 맞을 때만 더해요
  recommended: () =>
    http.get('/support-programs/recommendations/me').then((r) => {
      const { region, district } = useBenefitProfile.getState()
      const mine = localProgramsFor(region).filter((p) => !p.conditions?.district || p.conditions.district === district)
      return [...list(r), ...mine.map(toBenefit)]
    }),
}

export const programApi = {
  list: (query) => http.get('/support-programs', { query }),
  get: (id) => http.get(`/support-programs/${id}`),
  eligibility: (id) => http.get(`/support-programs/${id}/eligibility`),
}

export const matchApi = {
  request: (body) => http.post('/matches', body),
  mine: () => http.get('/matches/me'),
}

export const applicationApi = {
  create: (body) => http.post('/applications', body),
  mine: (query) => http.get('/applications/me', { query }),
  get: (id) => http.get(`/applications/${id}`),
  cancel: (id) => http.patch(`/applications/${id}/cancel`),
}

// 알림 (서버 main): GET /notifications/me?isRead=&page=&size= → Page { content: [{ notificationId, type, title, content, link, isRead, createdAt }], totalElements }
//   type: GRANT_RECEIVED(지원금 받음) | PAYMENT_DONE(결제) | GRANT_EXPIRING(기한 임박) | DISASTER_ALERT(재난 위험) | NEW_BENEFIT(새 지원금)
//   예전 응답(배열, id/read/message/riskLevel)도 받을 수 있게 모양을 맞춰요.
const toNotification = (n) => ({
  ...n,
  notificationId: n.notificationId ?? n.id,
  isRead: n.isRead ?? n.read ?? false,
  content: n.content ?? n.message,
  type: n.type ?? (n.riskLevel ? 'DISASTER_ALERT' : undefined),
})
export const notificationApi = {
  mine: async ({ isRead, page = 0, size = 6 } = {}) => {
    const r = await http.get('/notifications/me', { query: { isRead, page, size } })
    if (Array.isArray(r)) {
      const all = r.map(toNotification)
      const list = isRead === undefined ? all : all.filter((n) => n.isRead === isRead)
      return { content: list.slice(page * size, page * size + size), totalElements: list.length }
    }
    return { ...r, content: (r?.content ?? []).map(toNotification), totalElements: r?.totalElements ?? 0 }
  },
  read: (id) => http.patch(`/notifications/${id}/read`),
  readAll: () => http.patch('/notifications/read-all'),
}
