import { Link } from 'react-router-dom'
import { fundApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { won } from '../../api/labels'
import { FEATURES } from '../../config/features'
import { useAuth } from '../../auth/auth'
import { FONT_SIZES, MODES, josa, sentences, useScreenSpeech, useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import { Button, Card, IconBox, List, Row, Screen, Section } from '../../components/ui/kit'

const ROLE = { VULNERABLE: '우선 지원 대상', GENERAL: '일반', ADMIN: '관리자' }

export function MyPage() {
  const { isLoggedIn, user, logout } = useAuth()
  const { fontSize, setFontSize, voiceGuide, setVoiceGuide, mode, setMode, notify } = useSettings()
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  useScreenSpeech(
    isLoggedIn && fund.loading
      ? null
      : sentences(
          '내 정보 화면이에요.',
          isLoggedIn ? `${user?.name ?? '회원'}님으로 로그인돼 있어요.` : '지금은 로그인하지 않고 둘러보는 중이에요.',
          fund.data && `쓸 수 있는 돈은 ${won(fund.data.balance)}, 받은 지원금은 ${won(fund.data.totalGranted)}이에요.`,
          isLoggedIn && '내 지원금 자세히 보기 버튼을 누르면 어떤 지원금인지와 쓴 내역을 볼 수 있어요.',
          'QR 결제, 사용처, 대피소로 가는 메뉴가 있어요.',
          `보기 설정에서 화면 모드는 ${MODES[mode ?? 'standard'].label}이에요.`,
          `글자 크기를 바꿀 수 있어요. 지금 글자 크기는 ${josa(FONT_SIZES.find((f) => f.key === fontSize)?.label, '이에요/예요')}.`,
          '화면 읽어 주기는 켜져 있어요.',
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
        <Row to="/qr" icon="qr" title="QR 결제" desc="가게에서 보여 주기" />
        <Row to="/places" icon="store" title="사용처" desc="지원금을 쓸 수 있는 가게 · 약국" />
        <Row to="/shelters" icon="shield" tone="point" title="대피소" desc="가까운 대피소 찾기" />
        {user?.role === 'ADMIN' && <Row to="/admin" icon="shield" title="관리자 화면" desc="사용처 · 지원금 · 단말기 관리" />}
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
            <div className="grid grid-cols-3 gap-1 rounded-[16px] bg-sky-50 p-1" role="radiogroup" aria-label="글자 크기">
              {FONT_SIZES.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="radio"
                  aria-checked={fontSize === f.key}
                  onClick={() => setFontSize(f.key)}
                  className={`h-12 rounded-[12px] font-bold ${fontSize === f.key ? 'bg-white text-ink-strong shadow-sm' : 'text-sub'}`}
                  style={{ fontSize: f.px }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={voiceGuide}
            onClick={() => {
              setVoiceGuide(!voiceGuide)
              notify(voiceGuide ? '화면 읽어 주기를 껐어요.' : '화면 읽어 주기를 켰어요. 화면에 나온 내용을 읽어 드려요.')
            }}
            className="flex items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2 text-t16 font-bold text-ink">
              <Icon name="volume" size={22} /> 화면 읽어 주기
            </span>
            <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${voiceGuide ? 'bg-brand' : 'bg-sky-100'}`}>
              <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${voiceGuide ? 'left-7' : 'left-1'}`} />
            </span>
          </button>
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
