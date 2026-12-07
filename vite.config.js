import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { defineConfig, loadEnv } from 'vite'

// 같은 와이파이의 다른 기기(아이패드·휴대폰)가 이 컴퓨터에 들어올 주소. 결제 QR에 넣어요 (lib/userQr.js)
function lanAddress() {
  for (const [name, list] of Object.entries(networkInterfaces())) {
    if (/^(lo|utun|awdl|llw|bridge|docker|veth|vmnet)/.test(name)) continue
    const v4 = (list ?? []).find((a) => a.family === 'IPv4' && !a.internal)
    if (v4) return v4.address
  }
  return ''
}

// 개발 중에는 /api 요청을 백엔드 서버로 넘겨요 (CORS 걱정 없이).
// 서버 주소가 다르면 .env 파일의 VITE_API_PROXY 를 바꿔 주세요.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const target = env.VITE_API_PROXY || 'http://localhost:8080'
  const lan = lanAddress()
  return {
    plugins: [react(), tailwindcss()],
    define: { __LAN_HOST__: JSON.stringify(lan) },
    server: {
      // npm run dev:https → https로 켜요. 휴대폰·아이패드에서도 내 위치·마이크·카메라가 돼요 (인증서는 scripts/make-cert.mjs가 만들어요)
      https:
        mode === 'https' && existsSync('.cert/key.pem')
          ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') }
          : undefined,
      // 휴대폰을 같은 와이파이가 아닌 곳에서도 열 수 있게 https 터널 주소를 허용해요 (ngrok, cloudflared)
      allowedHosts: ['.ngrok-free.app', '.ngrok.app', '.trycloudflare.com'],
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          // 백엔드가 꺼져 있으면 vite는 내용 없는 500을 줘요.
          // 화면에서 "서버 오류"와 헷갈리지 않게 503 + 안내 문구로 바꿔 줘요.
          configure(proxy) {
            // 개발 서버를 거치면 브라우저 입장에서는 같은 주소라 CORS가 필요 없어요.
            // 그런데 브라우저가 붙인 Origin(localhost:5173)이 그대로 가면, 허용 목록이 빈 서버(daonpay.cors.allowed-origins)가
            // 403으로 막아요. 그래서 백엔드로 넘길 때 Origin을 떼요. (배포 주소는 서버의 DAONPAY_CORS_ALLOWED_ORIGINS에 넣어야 해요)
            proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
            proxy.on('error', (err, _req, res) => {
              if (!res || res.headersSent || typeof res.writeHead !== 'function') return
              res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
              res.end(
                JSON.stringify({
                  code: 'BACKEND_UNREACHABLE',
                  message: `백엔드 서버(${target})에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요.`,
                }),
              )
            })
          },
        },
      },
    },
  }
})
