// 사용자가 보여 주는 결제 QR
// 서버 QR 토큰(POST /api/qr)에 결제할 금액을 붙여서 담아요:  daonpay-qr:<금액>:<토큰>
// 가게 단말기는 이걸 읽어 금액을 보여 주고, 토큰만 서버(/api/qr/verify)로 보내요.
// (서버가 금액을 직접 받게 되면 이 형식은 그대로 두고 단말기에서 금액도 같이 보내면 돼요)

const PREFIX = 'daonpay-qr:'

// 결제 QR 안에는 '단말기 화면 주소'를 넣어요:  http://<이 컴퓨터>:5173/terminal?qr=daonpay-qr:<금액>:<토큰>
//   → 가게 아이패드·휴대폰의 기본 카메라로 찍기만 해도 단말기 화면이 열리고 바로 결제돼요 (QR 읽는 프로그램 없이)
//   → 단말기 화면의 카메라로 찍어도 똑같이 읽어요 (parseUserQr)
// 이 화면을 localhost로 열었으면 다른 기기가 들어올 수 없으니, 같은 와이파이 주소(__LAN_HOST__)로 바꿔 넣어요.
function terminalBase() {
  const { protocol, hostname, port, origin } = window.location
  const local = hostname === 'localhost' || hostname.startsWith('127.')
  // eslint-disable-next-line no-undef
  const lan = typeof __LAN_HOST__ === 'string' ? __LAN_HOST__ : ''
  return local && lan ? `${protocol}//${lan}${port ? `:${port}` : ''}` : origin
}
export const buildUserQr = (token, amount) => `${terminalBase()}/terminal?qr=${encodeURIComponent(`${PREFIX}${amount}:${token}`)}`

export function parseUserQr(text) {
  let t = (text || '').trim()
  // 주소 모양이면 ?qr= 안의 값을 꺼내요
  if (/^https?:\/\//.test(t)) {
    try {
      t = new URL(t).searchParams.get('qr') ?? t
    } catch {
      /* 주소가 아니면 그대로 */
    }
  }
  if (!t.startsWith(PREFIX)) return { token: t, amount: null }
  const rest = t.slice(PREFIX.length)
  const i = rest.indexOf(':')
  return { amount: Number(rest.slice(0, i)) || null, token: rest.slice(i + 1) }
}

// 같은 컴퓨터의 다른 탭(단말기 ↔ 사용자)끼리 "결제됨"을 알려 줘요.
// 서버에 'QR 결제 상태 확인' API가 생기기 전, 노트북 한 대로 시연할 때 쓰는 방법이에요.
const CHANNEL = 'daonpay-qr'
export function announceVerified(payload) {
  try {
    const ch = new BroadcastChannel(CHANNEL)
    ch.postMessage(payload)
    ch.close()
  } catch {
    /* 지원 안 하는 브라우저면 넘어가요 */
  }
}
export function listenVerified(fn) {
  try {
    const ch = new BroadcastChannel(CHANNEL)
    ch.onmessage = (e) => fn(e.data)
    return () => ch.close()
  } catch {
    return () => {}
  }
}
