// 지원금 지급 정보 (어떤 지원금인지)
// 서버는 지금 금액만 저장해요. 관리자가 지급할 때 적은 지원금 이름 · 재난 종류 · 기관 · 사용 기한 · 안내를
// 서버가 저장하기 전까지 이 브라우저에 남겨 두고, 같은 브라우저의 사용자 화면에서 보여 줘요.
// 서버의 GET /support-funds/me/grants 가 생기면 그 내용을 먼저 써요 (요청서: docs/지원금내역API_요청서.md).

const KEY = 'daonpay.grantInfo.v1'

function loadAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

// info: { amount, programName, disasterType, organization, expiresAt, memo }
export function saveGrantInfo(userId, info) {
  const all = loadAll()
  const list = all[userId] ?? []
  list.unshift({ id: `${Date.now()}`, grantedAt: new Date().toISOString(), ...info })
  all[userId] = list.slice(0, 50)
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* 저장 공간이 없으면 남기지 못해요 */
  }
}

export function readGrantInfo(userId) {
  if (userId == null) return []
  return loadAll()[userId] ?? []
}
