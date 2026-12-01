// 결제 QR에 담는 주소 만들기 / 읽기
// - 서버 결제 요청이 있으면: https://<주소>/pay/<요청코드>
// - 서버 기능이 아직 없으면(임시): https://<주소>/pay?place=1&amount=5000&t=<단말기코드>&r=<요청번호>
// 주소를 담기 때문에 휴대폰 기본 카메라로 찍어도 바로 결제 화면이 열려요.

export const serverPayLink = (code) => `${window.location.origin}/pay/${encodeURIComponent(code)}`

export function localPayLink({ placeId, amount, terminalCode, requestId }) {
  const q = new URLSearchParams({ place: String(placeId), amount: String(amount), t: terminalCode, r: requestId })
  return `${window.location.origin}/pay?${q}`
}

// 찍은 글자에서 결제 화면 경로를 꺼내요. 결제 QR이 아니면 null
export function payPathFrom(text) {
  if (!text) return null
  try {
    const u = new URL(text.trim(), window.location.origin)
    if (!u.pathname.startsWith('/pay')) return null
    return `${u.pathname}${u.search}`
  } catch {
    return null
  }
}
