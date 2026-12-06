// TanStack Query 키 모음
// 같은 데이터는 같은 키를 써요. 그래야 여러 화면이 한 번 불러온 결과를 같이 쓰고(캐시),
// 결제·지급처럼 데이터가 바뀌었을 때 키 하나로 관련 화면을 한꺼번에 새로 불러올 수 있어요(invalidate).
//   예) 결제가 끝나면 invalidate(['fund']) → 홈·내 정보·QR 화면의 잔액이 모두 새로 고쳐져요.
export const qk = {
  fund: ['fund', 'me'],
  fundHistory: ['fund', 'history'],
  fundGrants: ['fund', 'grants'],

  places: (filter = {}) => ['places', 'list', filter],
  place: (id) => ['places', 'detail', String(id)],
  placeHistory: (id) => ['places', 'history', String(id)],
  placeNames: (ids) => ['places', 'names', [...ids].sort().join(',')],
  whitelist: (filter = {}) => ['whitelist', filter],

  benefits: (filter = {}) => ['benefits', 'list', filter],
  benefit: (id) => ['benefits', 'detail', String(id)],
  benefitRecommended: ['benefits', 'recommended'],

  adminStats: ['admin', 'stats'],
  proposals: (status) => ['admin', 'proposals', status || 'ALL'],
  proposalAudits: (id) => ['admin', 'proposals', 'audits', String(id)],
  terminals: ['admin', 'terminals'],
  automation: ['admin', 'automation'],
  automationLogs: (job) => ['admin', 'automation', 'logs', job],
  disasterAlerts: ['admin', 'disaster-alerts'],
  areaGrants: (status) => ['admin', 'area-grants', status || 'ALL'],
  areaGrantPreview: (region, district) => ['admin', 'area-grants', 'preview', region, district],

  paymentRequest: (code) => ['payments', String(code)],
  notifications: (filter = {}) => ['notifications', filter],
  me: ['users', 'me'],
  incomeAssessment: ['users', 'me', 'income-assessment'],
  disasters: (filter = {}) => ['disasters', filter],

  // 서버 준비 전 화면 (config/features.js)
  programs: (filter = {}) => ['programs', 'list', filter],
  program: (id) => ['programs', 'detail', String(id)],
  eligibility: (id, need) => ['programs', 'eligibility', String(id), need ?? null],
  matches: ['matches', 'me'],
  applications: (status) => ['applications', 'list', status || 'ALL'],
  application: (id) => ['applications', 'detail', String(id)],
}
