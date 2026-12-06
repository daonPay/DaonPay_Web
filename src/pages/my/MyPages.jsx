import { Link } from 'react-router-dom'
import { fundApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { incomeLabel, shortRegion, won } from '../../api/labels'
import { useShallow } from 'zustand/react/shallow'
import { pickProfile, useBenefitProfile } from '../../lib/benefitProfile'
import { manText } from '../../lib/income'
import { FEATURES } from '../../config/features'
import { useAuth } from '../../auth/auth'
import { FONT_SIZES, MODES, SPEECH_RATES, josa, sentences, useScreenSpeech, useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, IconBox, List, Row, Screen, Section } from '../../components/ui/kit'

const ROLE = { VULNERABLE: '먼저 돕는 분', GENERAL: '일반', ADMIN: '관리자' }

export function MyPage() {
  const { isLoggedIn, user, logout } = useAuth()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const { fontSize, setFontSize, voiceGuide, setVoiceGuide, mode, setMode, notify, speak, speechRate, setSpeechRate } = useSettings()
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  useScreenSpeech(
    isLoggedIn && fund.loading
      ? null
      : sentences(
          '내 정보 화면이에요.',
          isLoggedIn ? `${user?.name ?? '회원'}님으로 로그인돼 있어요.` : '지금은 로그인하지 않고 둘러보는 중이에요.',
          fund.data && `쓸 수 있는 돈은 ${won(fund.data.balance)}, 받은 지원금은 ${won(fund.data.totalGranted)}이에요.`,
          isLoggedIn && '내 지원금 자세히 보기 버튼을 누르면 어떤 지원금인지와 쓴 내역을 볼 수 있어요.',
          'QR 결제, 가게, 대피소로 가는 메뉴가 있어요.',
          `보기 설정에서 화면 모드는 ${MODES[mode ?? 'standard'].label}이에요.`,
          `글자 크기를 바꿀 수 있어요. 지금 글자 크기는 ${josa(FONT_SIZES.find((f) => f.key === fontSize)?.label, '이에요/예요')}.`,
          `읽는 빠르기는 ${josa(SPEECH_RATES.find((r) => r.key === speechRate)?.label, '이에요/예요')}.`,
          `자동으로 읽어 주기는 ${voiceGuide ? '켜져' : '꺼져'} 있어요.`,
        ),
  )

  return (
    <Screen title="내 정보">
      {isLoggedIn ? (
        <Card className="flex items-center gap-4 p-5">
          <IconBox name="user" size="lg" />
          <div className="flex min-w-0 flex-col">
            <span className="text-t20 font-bold text-ink-strong">{user?.name ? `${user.name}님` : '내 계정'}</span>
            <span className="truncate text-t14 text-sub">{[user?.email, ROLE[user?.role]].filter(Boolean).join(' · ')}</span>
            {user?.userId && <span className="text-t13 text-mute">회원번호 {user.userId}</span>}
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col gap-3 p-5">
          <p className="text-t18 font-bold text-ink-strong">지금은 둘러보는 중이에요</p>
          <p className="text-t15 text-sub">잔액 확인과 QR 결제는 로그인하면 바로 할 수 있어요.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button to="/login">로그인</Button>
            <Button to="/signup" variant="sky">
              회원가입
            </Button>
          </div>
        </Card>
      )}

      {/* 가입 정보: 지원금 추천 · 재난 알림/지역 지급 대상 · 가게·대피소 기준 위치에 써요 */}
      {isLoggedIn && (
        <Link to="/my/profile" className="flex items-center gap-3 rounded-[24px] bg-white p-4 shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)]">
          <IconBox name="home" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-t16 font-bold text-ink-strong">
              {profile.region && profile.district ? `${shortRegion(profile.region)} ${profile.district}에 살아요` : '사는 시·군·구를 알려 주세요'}
            </span>
            <span className="text-t14 text-sub">
              {[profile.age != null && `만 ${profile.age}세`, profile.monthlyIncome != null ? `한 달 소득 ${manText(profile.monthlyIncome)}${profile.householdSize ? ` (${profile.householdSize}명)` : ''}` : profile.incomeBracket && `형편 ${incomeLabel(profile.incomeBracket)}`].filter(Boolean).join(' · ') ||
                '재난 알림과 지원금을 사는 곳으로 보내 드려요'}
            </span>
          </span>
          <span className="text-t14 font-bold text-brand">바꾸기</span>
        </Link>
      )}

      {isLoggedIn && (
        <Card className="flex flex-col">
          <div className="grid grid-cols-2 divide-x divide-sky-100 py-4">
            <div className="flex flex-col items-center gap-1">
              <span className="text-t14 text-sub">쓸 수 있는 돈</span>
              <span className="text-t20 font-bold text-brand">{fund.data ? won(fund.data.balance) : '-'}</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-t14 text-sub">받은 지원금</span>
              <span className="text-t20 font-bold text-ink-strong">{fund.data ? won(fund.data.totalGranted) : '-'}</span>
            </div>
          </div>
          <Link
            to="/my/fund"
            className="flex items-center justify-center gap-1 border-t border-sky-50 py-3.5 text-t16 font-bold text-brand"
          >
            <Icon name="gift" size={20} /> 내 지원금 자세히 보기
            <Icon name="chevronRight" size={18} />
          </Link>
        </Card>
      )}

      <List>
        <Row to="/benefits" icon="gift" title="지원금 목록" desc="받을 수 있는 지원금 · 받은 지원금 · 받는 조건" />
        <Row to="/benefits/find" icon="search" title="지원금 찾아보기" desc="질문에 답하고 더 받을 수 있는 지원금 찾기" />
        <Row to="/benefits/applied" icon="file" title="내 신청 내역" desc="신청서 · 신청한 지원금" />
        <Row to="/qr" icon="qr" title="QR 결제" desc="가게에서 보여 주기" />
        <Row to="/places" icon="store" title="가게" desc="지원금을 쓸 수 있는 가게 · 약국" />
        <Row to="/shelters" icon="shield" tone="point" title="대피소" desc="가까운 대피소 찾기" />
        {user?.role === 'ADMIN' && <Row to="/admin" icon="shield" title="관리자 화면" desc="가게 · 지원금 · 단말기 관리" />}
        {FEATURES.benefits && <Row to="/applications" icon="file" title="내 신청" desc="지원금 진행 상황" />}
      </List>

      <Section title="보기 설정">
        <Card className="flex flex-col gap-5 p-5">
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2 text-t16 font-bold text-ink">
              <Icon name="home" size={22} /> 화면 모드
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-[16px] bg-sky-50 p-1" role="radiogroup" aria-label="화면 모드">
              {Object.entries(MODES).map(([k, m]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={(mode ?? 'standard') === k}
                  onClick={() => {
                    setMode(k)
                    notify(`${m.label}으로 바꿨어요.`)
                  }}
                  className={`h-12 rounded-[12px] text-t16 font-bold ${(mode ?? 'standard') === k ? 'bg-white text-ink-strong shadow-sm' : 'text-sub'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2 text-t16 font-bold text-ink">
              <Icon name="type" size={22} /> 글자 크기
            </span>
            <div className="grid grid-cols-5 gap-1 rounded-[16px] bg-sky-50 p-1" role="radiogroup" aria-label="글자 크기">
              {FONT_SIZES.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="radio"
                  aria-checked={fontSize === f.key}
                  aria-label={f.label}
                  onClick={() => setFontSize(f.key)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-[12px] font-bold ${fontSize === f.key ? 'bg-white text-ink-strong shadow-sm ring-2 ring-brand' : 'text-sub'}`}
                >
                  <span className="leading-none" style={{ fontSize: f.px * 1.25 }}>
                    가
                  </span>
                  <span className="text-t11 leading-tight whitespace-nowrap">{f.label}</span>
                </button>
              ))}
            </div>
            <p className="rounded-[12px] bg-surface px-3 py-2 text-t15 text-ink">지금 글자 크기는 이 정도예요. 읽기 편한 크기를 골라 주세요.</p>
          </div>
          <Toggle
            icon="volume"
            label="자동으로 읽어 주기"
            desc="화면이 바뀌거나 버튼을 누르면 읽어 줘요"
            on={voiceGuide}
            onClick={() => {
              setVoiceGuide(!voiceGuide)
              notify(voiceGuide ? '자동으로 읽어 주기를 껐어요.' : '자동으로 읽어 주기를 켰어요.')
            }}
          />
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2 text-t16 font-bold text-ink">
              <Icon name="clock" size={22} /> 읽는 빠르기
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-[16px] bg-sky-50 p-1" role="radiogroup" aria-label="읽는 빠르기">
              {SPEECH_RATES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  role="radio"
                  aria-checked={speechRate === r.key}
                  data-no-speak
                  onClick={() => {
                    setSpeechRate(r.key)
                    speak('이 빠르기로 읽어 드릴게요. 다온페이로 지원금을 쉽게 쓰세요.')
                  }}
                  className={`h-12 rounded-[12px] text-t16 font-bold ${speechRate === r.key ? 'bg-white text-ink-strong shadow-sm' : 'text-sub'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </Section>

      <Card className="flex items-center gap-3 p-4">
        <IconBox name="phone" tone="sky" />
        <div className="flex flex-1 flex-col">
          <span className="text-t16 font-bold text-ink">도움이 필요하면 전화하세요</span>
          <span className="text-t14 text-sub">재난지원 콜센터 · 평일 09:00–18:00</span>
        </div>
        <a href="tel:110" className="rounded-full bg-sky-50 px-4 py-2.5 text-t15 font-bold text-brand">
          110
        </a>
      </Card>

      {isLoggedIn && (
        <button
          type="button"
          onClick={() => {
            logout()
            notify('로그아웃했어요.')
          }}
          className="mx-auto flex items-center gap-1.5 py-2 text-t15 font-bold text-sub"
        >
          <Icon name="logout" size={18} /> 로그아웃
        </button>
      )}
    </Screen>
  )
}

function Toggle({ icon, label, desc, on, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex items-center justify-between gap-3 text-left">
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 text-t16 font-bold text-ink">
          <Icon name={icon} size={22} /> {label}
        </span>
        <span className="pl-8 text-t14 text-sub">{desc}</span>
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-toggle-off'}`}>
        <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
      </span>
    </button>
  )
}
