// 새 탭을 로그인된 상태로 열기 (시연 준비에서 사용자 탭·단말기 탭을 바로 열 때 써요)
// - 여는 탭: 넘길 값(sessionStorage 키 → 값)을 1분짜리 일회용 칸에 잠깐 넣고 ?handoff=번호 로 새 탭을 열어요.
// - 열린 탭: 이 파일이 처음 불릴 때 그 값을 자기 탭 sessionStorage로 옮기고, 일회용 칸과 주소의 번호는 지워요.
// 탭마다 로그인이 따로라서(api/client.js) 관리자 탭의 로그인은 그대로예요.

const PREFIX = 'daonpay.handoff.'
const TTL = 60 * 1000

export function openWithHandoff(path, entries) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify({ at: Date.now(), entries }))
  } catch {
    /* 저장소를 못 쓰면 그냥 열어요 */
  }
  const sep = path.includes('?') ? '&' : '?'
  window.open(`${path}${sep}handoff=${id}`, '_blank')
}

// 앱이 시작될 때 한 번 (api/client.js에서 불러요)
export function adoptHandoff() {
  if (typeof window === 'undefined') return
  try {
    // 오래된 일회용 칸 정리
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (!k?.startsWith(PREFIX)) continue
      const v = JSON.parse(localStorage.getItem(k) || 'null')
      if (!v || Date.now() - v.at > TTL) localStorage.removeItem(k)
    }
    const url = new URL(window.location.href)
    const id = url.searchParams.get('handoff')
    if (!id) return
    const raw = localStorage.getItem(PREFIX + id)
    localStorage.removeItem(PREFIX + id)
    url.searchParams.delete('handoff')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    const v = JSON.parse(raw || 'null')
    if (!v || Date.now() - v.at > TTL) return
    for (const [k, val] of Object.entries(v.entries ?? {})) sessionStorage.setItem(k, val)
  } catch {
    /* 못 옮기면 평소처럼 로그인 화면이 나와요 */
  }
}
