import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// 개발 중에는 /api 요청을 백엔드 서버로 넘겨요 (CORS 걱정 없이).
// 서버 주소가 다르면 .env 파일의 VITE_API_PROXY 를 바꿔 주세요.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const target = env.VITE_API_PROXY || 'http://localhost:8080'
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          // 백엔드가 꺼져 있으면 vite는 내용 없는 500을 줘요.
          // 화면에서 "서버 오류"와 헷갈리지 않게 503 + 안내 문구로 바꿔 줘요.
          configure(proxy) {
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
