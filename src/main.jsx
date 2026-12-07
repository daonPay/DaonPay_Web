import './reset' // ?reset → 저장된 기록 지우고 첫 화면부터 (가장 먼저)
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { queryClient } from './lib/queryClient'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* 서버 상태(서버 데이터)는 TanStack Query, 클라이언트 상태는 Zustand(src/stores) */}
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
