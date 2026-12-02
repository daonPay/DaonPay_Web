import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AuthProvider from './auth/AuthProvider'
import AppLayout from './components/layout/AppLayout'
import { FEATURES } from './config/features'
import SettingsProvider from './context/SettingsProvider'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'
import { ApplicationDetailPage, ApplicationsPage } from './pages/benefits/ApplicationsPage'
import BenefitDetailPage from './pages/benefits/BenefitDetailPage'
import BenefitsPage from './pages/benefits/BenefitsPage'
import FindPage from './pages/benefits/FindPage'
import AdminFunds from './pages/admin/AdminFunds'
import AdminHome from './pages/admin/AdminHome'
import AdminImport from './pages/admin/AdminImport'
import AdminLayout from './pages/admin/AdminLayout'
import { AdminPlaceDetail, AdminPlaces } from './pages/admin/AdminPlaces'
import AdminProposals from './pages/admin/AdminProposals'
import AdminSetup from './pages/admin/AdminSetup'
import AdminTerminals from './pages/admin/AdminTerminals'
import { LoginPage, SignupPage } from './pages/auth/AuthPages'
import { MyPage } from './pages/my/MyPages'
import { BenefitFindPage, BenefitInfoPage } from './pages/benefits/WelfarePages'
import { FundHistoryPage } from './pages/my/FundHistoryPage'
import { PlaceDetailPage, PlacesPage } from './pages/places/PlacePages'
import PayPage from './pages/qr/PayPage'
import QrPage from './pages/qr/QrPage'
import TerminalPage from './pages/terminal/TerminalPage'

// 세 가지 화면
// - 사용자 (/)        : 잔액 확인 → 사용처·대피소 찾기(말로도) → QR 보여 주기   [모바일]
// - 관리자 (/admin)   : 사용처·AI 제안·지원금·단말기 관리                       [PC]
// - 가게 단말기 (/terminal) : 손님 QR 확인
export default function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* 로그인 · 회원가입은 아래 탭 없는 따로 된 화면 */}
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignupPage />} />
            {/* 관리자 (PC) */}
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminHome />} />
              <Route path="places" element={<AdminPlaces />} />
              <Route path="places/:id" element={<AdminPlaceDetail />} />
              <Route path="import" element={<AdminImport />} />
              <Route path="setup" element={<AdminSetup />} />
              <Route path="proposals" element={<AdminProposals />} />
              <Route path="funds" element={<AdminFunds />} />
              <Route path="terminals" element={<AdminTerminals />} />
            </Route>
            {/* 가게 단말기 */}
            <Route path="terminal" element={<TerminalPage />} />
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="places" element={<PlacesPage key="use" />} />
              <Route path="places/:id" element={<PlaceDetailPage />} />
              <Route path="shelters" element={<PlacesPage key="shelter" mode="shelter" />} />
              <Route path="qr" element={<QrPage />} />
              {/* 가게 결제 QR을 찍으면 열리는 결제 화면 */}
              <Route path="pay" element={<PayPage />} />
              <Route path="pay/:code" element={<PayPage />} />
              <Route path="my" element={<MyPage />} />
              <Route path="my/fund" element={<FundHistoryPage />} />
              {/* 받을 수 있는 지원금 찾기 (공공서비스 혜택 + 내 조건 3단계 판정) */}
              <Route path="welfare" element={<BenefitFindPage />} />
              <Route path="welfare/:id" element={<BenefitInfoPage />} />
              {/* 서버에 API가 생기면 config/features.js 에서 켜요 */}
              {FEATURES.benefits && (
                <>
                  <Route path="benefits" element={<BenefitsPage />} />
                  <Route path="benefits/:id" element={<BenefitDetailPage />} />
                  <Route path="find" element={<FindPage />} />
                  <Route path="applications" element={<ApplicationsPage />} />
                  <Route path="applications/:id" element={<ApplicationDetailPage />} />
                </>
              )}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </SettingsProvider>
  )
}
