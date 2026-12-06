import { Link } from 'react-router-dom'
import { fundApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { won } from '../api/labels'
import { useAuth } from '../auth/auth'
import AccessBar from '../components/AccessBar'
import AreaAlert from '../components/AreaAlert'
import { areaAlertSentence, useAreaAlerts } from '../lib/areaAlerts'
import BenefitSuggest from '../components/BenefitSuggest'
import { suggestSentence, useBenefitSuggestions } from '../lib/benefitSuggest'
import VoiceAsk from '../components/VoiceAsk'
import Icon from '../components/ui/Icon'
import { sentences, useScreenSpeech, useSettings } from '../context/settings'

// 고령층 전용 홈 ('쉬운 화면')
// 어르신이 다온페이로 하는 일은 결국 네 가지예요: 남은 돈 확인 → 쓸 수 있는 가게 찾기 → QR로 결제 → (위급할 때) 대피소.
// 그래서 글을 읽지 않아도 고를 수 있게 큰 그림 버튼 4개만 두고, 남은 돈은 눌러서 소리로도 들을 수 있게 했어요.
const TILES = [
  { to: '/qr', icon: 'qr', title: 'QR로 결제', desc: '가게에서 계산할 때', primary: true },
  { to: '/places', icon: 'store', title: '쓸 수 있는 가게', desc: '가까운 곳부터 보여요' },
  { to: '/my/fund', icon: 'gift', title: '내 지원금', desc: '받은 돈과 쓴 돈' },
  { to: '/shelters', icon: 'shield', title: '가까운 대피소', desc: '위급할 때', point: true },
]

const HOW_TO_PAY = [
  '가게에서 계산할 때 화면 가운데 아래의 QR 결제 버튼을 눌러요.',
  '숫자판으로 계산할 금액을 넣고, 금액이 맞는지 한 번 더 확인해요.',
  '화면에 나온 QR을 가게 사람에게 보여 주면, 지원금에서 바로 결제돼요.',
]

export default function SeniorHome() {
  const { isLoggedIn, user } = useAuth()
  const { speak } = useSettings()
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  const balance = fund.data?.balance
  const suggest = useBenefitSuggestions()
  const alerts = useAreaAlerts() // 사는 시·군·구에 온 재난 위험 · 지원금 입금

  useScreenSpeech(
    !isLoggedIn
      ? sentences(
          '다온페이 쉬운 화면이에요.',
          '받은 재난지원금을 QR 하나로 쓸 수 있어요.',
          '맨 위의 이 화면 듣기 버튼을 누르면 언제든 화면을 읽어 드려요. 그 아래에서 글자 크기를 바꿀 수 있어요.',
          '로그인 버튼을 누르거나, 처음이시면 회원가입 버튼을 눌러 주세요.',
        )
      : fund.loading
        ? null
        : sentences(
            `${user?.name ?? '회원'}님, 안녕하세요.`,
            areaAlertSentence(alerts),
            balance != null && `지금 쓸 수 있는 돈은 ${won(balance)}이에요.`,
            suggestSentence(suggest),
            '큰 버튼 네 개가 있어요. QR로 결제, 쓸 수 있는 가게, 내 지원금, 가까운 대피소예요.',
            '그 아래에는 받을 수 있는 지원금 버튼과 지원금 찾고 신청하기 버튼이 있어요.',
            '다시 듣고 싶으면 맨 위의 이 화면 듣기 버튼을 눌러 주세요.',
          ),
  )

  return (
    <div className="flex flex-col gap-5">
      <AccessBar big />

      {/* 사는 곳에 재난이 났거나 지원금이 들어왔으면 맨 위에 */}
      {isLoggedIn && <AreaAlert alerts={alerts} big />}

      {isLoggedIn ? (
        <button
          type="button"
          data-no-speak
          onClick={() => speak(balance != null ? `지금 쓸 수 있는 돈은 ${won(balance)}이에요.` : '남은 돈을 확인하고 있어요.')}
          className="flex flex-col gap-2 rounded-[28px] bg-white p-6 text-left shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]"
        >
          <span className="text-t20 text-sub">
            <b className="text-ink">{user?.name ?? '회원'}</b>님이 쓸 수 있는 돈
          </span>
          {fund.loading && !fund.data ? (
            <span className="h-12 w-56 animate-pulse rounded-[12px] bg-sky-50" />
          ) : fund.error ? (
            <span className="text-t18 text-danger">{fund.error.message}</span>
          ) : (
            <span className="text-t44 leading-tight font-bold tracking-tight text-ink-strong">{won(balance)}</span>
          )}
          <span className="mt-1 flex w-fit items-center gap-1.5 rounded-full bg-sky-50 px-4 py-2 text-t17 font-bold text-brand">
            <Icon name="volume" size={22} /> 눌러서 듣기
          </span>
        </button>
      ) : (
        <div className="flex flex-col gap-4 rounded-[28px] bg-white p-6 shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]">
          <p className="text-t28 leading-snug font-bold text-ink-strong">
            받은 지원금,
            <br />
            <span className="text-brand">QR 하나로</span> 써요
          </p>
          <Link to="/login" className="flex min-h-18 items-center justify-center gap-2 rounded-[20px] bg-brand text-t22 font-bold text-white">
            <Icon name="user" size={28} /> 로그인
          </Link>
          <Link to="/signup" className="flex min-h-16 items-center justify-center gap-2 rounded-[20px] bg-sky-50 text-t20 font-bold text-brand">
            처음이에요 · 회원가입
          </Link>
        </div>
      )}

      {/* 지금 신청할 수 있는 지원금 (내 상황에 맞춰 바로) */}
      <BenefitSuggest s={suggest} big max={1} />

      {/* 큰 그림 버튼 4개 */}
      <nav aria-label="자주 쓰는 기능" className="grid grid-cols-2 gap-3">
        {TILES.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`flex min-h-44 flex-col justify-between gap-3 rounded-[28px] p-5 transition-transform active:scale-[0.97] ${
              t.primary
                ? 'bg-gradient-to-br from-sky-400 to-brand text-white shadow-[0_12px_28px_rgba(31,99,224,0.3)]'
                : 'bg-white text-ink shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]'
            }`}
          >
            <span
              className={`grid size-16 place-items-center rounded-[20px] ${
                t.primary ? 'bg-white/20' : t.point ? 'bg-point-soft text-point' : 'bg-sky-50 text-brand'
              }`}
            >
              <Icon name={t.icon} size={38} strokeWidth={2.1} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-t24 leading-tight font-bold">{t.title}</span>
              <span className={`text-t16 ${t.primary ? 'text-white/90' : 'text-sub'}`}>{t.desc}</span>
            </span>
          </Link>
        ))}
      </nav>

      <Link
        to="/benefits"
        className="flex items-center gap-4 rounded-[28px] bg-white p-5 shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]"
      >
        <span className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-ok-soft text-ok">
          <Icon name="search" size={36} strokeWidth={2.1} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-t22 leading-tight font-bold text-ink-strong">받을 수 있는 지원금</span>
          <span className="text-t16 text-sub">받는 조건까지 알려 드려요</span>
        </span>
        <Icon name="chevronRight" size={28} className="text-sky-400" />
      </Link>

      <Link
        to="/benefits/find"
        className="flex items-center gap-4 rounded-[28px] bg-white p-5 shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]"
      >
        <span className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-sky-50 text-brand">
          <Icon name="file" size={36} strokeWidth={2.1} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-t22 leading-tight font-bold text-ink-strong">지원금 찾고 신청하기</span>
          <span className="text-t16 text-sub">질문에 답하면 신청서까지 만들어 드려요</span>
        </span>
        <Icon name="chevronRight" size={28} className="text-sky-400" />
      </Link>

      <VoiceAsk />

      {/* 결제 방법 (읽기 · 듣기) */}
      <section className="flex flex-col gap-4 rounded-[28px] bg-white p-6 shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-t22 font-bold text-ink-strong">결제하는 방법</h2>
          <button
            type="button"
            data-no-speak
            onClick={() => speak(`결제하는 방법을 알려 드릴게요. ${HOW_TO_PAY.map((s, i) => `${i + 1}. ${s}`).join(' ')}`)}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-sky-50 px-4 py-2.5 text-t17 font-bold text-brand"
          >
            <Icon name="volume" size={22} /> 듣기
          </button>
        </div>
        <ol className="flex flex-col gap-3">
          {HOW_TO_PAY.map((s, i) => (
            <li key={s} className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-t20 font-bold text-white">{i + 1}</span>
              <span className="pt-1 text-t18 leading-snug text-ink">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 rounded-[28px] bg-sky-50 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-brand">
            <Icon name="phone" size={30} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-t20 font-bold text-ink-strong">도움이 필요하세요?</span>
            <span className="text-t16 text-sub">평일 오전 9시~오후 6시</span>
          </span>
        </div>
        <a href="tel:110" className="flex min-h-16 items-center justify-center gap-2 rounded-[20px] bg-brand text-t20 font-bold text-white">
          <Icon name="phone" size={26} /> 110 전화하기
        </a>
      </section>
    </div>
  )
}
