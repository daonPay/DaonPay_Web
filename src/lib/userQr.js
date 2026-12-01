// 사용자가 보여 주는 결제 QR
// 서버 QR 토큰(POST /api/qr)에 결제할 금액을 붙여서 담아요:  daonpay-qr:<금액>:<토큰>
// 가게 단말기는 이걸 읽어 금액을 보여 주고, 토큰만 서버(/api/qr/verify)로 보내요.
// (서버가 금액을 직접 받게 되면 이 형식은 그대로 두고 단말기에서 금액도 같이 보내면 돼요)

const PREFIX = 'daonpay-qr:'

export const buildUserQr = (token, amount) => `${PREFIX}${amount}:${token}`

export function parseUserQr(text) {
  const t = (text || '').trim()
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
