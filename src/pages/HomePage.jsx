import { Link } from 'react-router-dom'
import { disasterApi, fundApi, whitelistApi } from '../api/endpoints'
import { useApi } from '../api/hooks'
import { qk } from '../api/queryKeys'
import { disasterType, placeCategory, won } from '../api/labels'
import { useAuth } from '../auth/auth'
import AccessBar from '../components/AccessBar'
import AreaAlert from '../components/AreaAlert'
import { areaAlertSentence, useAreaAlerts } from '../lib/areaAlerts'
import BenefitSuggest from '../components/BenefitSuggest'
import { suggestSentence, useBenefitSuggestions } from '../lib/benefitSuggest'
import ModePicker from '../components/ModePicker'
import VoiceAsk from '../components/VoiceAsk'
import Icon from '../components/ui/Icon'
import { Async, Button, Card, List, MoreLink, Row, Section } from '../components/ui/kit'
import { FEATURES } from '../config/features'
import { listOut, sentences, useScreenSpeech, useSettings } from '../context/settings'
import SeniorHome from './SeniorHome'

// 홈: 처음이면 화면 고르기 → 쉬운 화면(고령층) 또는 기본 화면
export default function HomePage() {
  const { mode } = useSettings()
  if (mode === null) return <ModePicker />
  return mode === 'senior' ? <SeniorHome /> : <StandardHome />
}

// 기본 화면 홈: ① 내 지원금 얼마? ② 어디서 쓰지? ③ 말로 찾기 — 꼭 필요한 것만
function StandardHome() {
  const { isLoggedIn, user } = useAuth()
  const fund = useApi(qk.fund, () => fundApi.me(), { enabled: isLoggedIn })
  const places = useApi(qk.whitelist({ page: 0, size: 4 }), () => whitelistApi.list({ page: 0, size: 4 }), { enabled: isLoggedIn })
  const disasters = useApi(qk.disasters({ status: 'ONGOING', size: 1 }), () => disasterApi.list({ status: 'ONGOING', page: 0, size: 1 }), { enabled: FEATURES.disasters })
  const suggest = useBenefitSuggestions()
  const alerts = useAreaAlerts() // 사는 시·군·구에 온 재난 위험 · 지원금 입금

  // 화면 읽어 주기: 지금 홈에 보이는 내용
  useScreenSpeech(
    !isLoggedIn
      ? sentences(
          '다온페이 홈이에요.',
          '받은 재난지원금을 QR 하나로 바로 쓸 수 있어요.',
          '화면 가운데에 로그인과 회원가입 버튼이 있어요.',
          '아래에는 가게, 약국, 대피소 바로가기와 말로 찾기 버튼이 있어요.',
        )
      : fund.loading || places.loading
        ? null
        : sentences(
            '다온페이 홈이에요.',
            areaAlertSentence(alerts),
            '맨 위의 이 화면 듣기 버튼을 누르면 언제든 화면을 읽어 드려요. 그 아래에서 글자 크기와 쉬운 화면을 바꿀 수 있어요.',
            fund.data && `${user?.name ?? '회원'}님이 쓸 수 있는 지원금은 ${won(fund.data.balance)}이에요.`,
            fund.data?.totalGranted > 0 && `지금까지 받은 지원금은 ${won(fund.data.totalGranted)}이에요.`,
            fund.data?.noWallet && '아직 받은 지원금이 없어요.',
            fund.data && '지원금 칸을 누르면 어떤 지원금인지와 쓴 내역을 자세히 볼 수 있어요.',
            suggestSentence(suggest),
            '그 아래에 QR 결제 버튼과 가게 보기 버튼이 있어요.',
            '가게, 약국, 대피소 바로가기와 말로 찾기, 지원금 목록 보기, 더 받을 지원금 찾기, 내 신청 내역 버튼도 있어요.',
            places.data?.content?.length > 0 && `지금 쓸 수 있는 곳은 ${listOut(places.data.content.map((p) => p.name))}이에요.`,
          ),
  )

  return (
    <div className="flex flex-col gap-6">
      {/* 보기 도우미: 읽어 주기 · 글자 크기 · 쉬운 화면 */}
      <AccessBar />

      {/* 사는 곳에 재난이 났거나 지원금이 들어왔으면 맨 위에 */}
      {isLoggedIn && <AreaAlert alerts={alerts} />}

      {/* 진행 중 재난 (서버 준비되면 FEATURES.disasters 켜기) */}
      {FEATURES.disasters && disasters.data?.content?.[0] && (
        <Link to="/shelters" className="flex items-center gap-3 rounded-[20px] bg-point-soft px-4 py-3 text-point">
          <Icon name={disasterType(disasters.data.content[0].disasterType).icon} size={24} />
          <span className="min-w-0 flex-1 truncate text-t16 font-bold">{disasters.data.content[0].disasterName}</span>
          <span className="text-t14 font-bold">대피소 보기</span>
        </Link>
      )}

      {/* ① 내 지원금 */}
      {isLoggedIn ? (
        <Card className="relative flex flex-col gap-5 overflow-hidden p-5">
          <span aria-hidden="true" className="pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-sky-50" />
          <Link
            to="/my/fund"
            aria-label="내 지원금 자세히 보기"
            data-no-speak
            className="relative -m-2 flex flex-col gap-1 rounded-[18px] p-2 transition-colors active:bg-sky-50/70"
          >
            <p className="flex items-center justify-between gap-2 text-t16 text-sub">
              <span>
                <b className="text-ink">{user?.name ?? '회원'}</b>님이 쓸 수 있는 지원금
              </span>
              <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-sky-50 px-2.5 py-1 text-t14 font-bold text-brand">
                자세히
                <Icon name="chevronRight" size={16} />
              </span>
            </p>
            {fund.loading && !fund.data ? (
              <span className="h-10 w-48 animate-pulse rounded-[10px] bg-sky-50" />
            ) : fund.error ? (
              <p className="text-t15 text-danger">{fund.error.message}</p>
            ) : (
              <>
                <p className="text-t40 leading-tight font-bold tracking-tight text-ink-strong">{won(fund.data?.balance)}</p>
                {fund.data?.noWallet && <p className="text-t14 text-sub">아직 받은 지원금이 없어요. 지급되면 여기에 바로 보여요.</p>}
                {fund.data?.totalGranted > 0 && (
                  <div className="mt-1 flex flex-col gap-1.5">
                    <div className="h-2 overflow-hidden rounded-full bg-sky-50">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-brand"
                        style={{ width: `${Math.min(100, (fund.data.balance / fund.data.totalGranted) * 100)}%` }}
                      />
                    </div>
                    <p className="text-t14 text-sub">받은 지원금 {won(fund.data.totalGranted)} 중 남은 돈</p>
                  </div>
                )}
              </>
            )}
          </Link>
          <div className="relative grid grid-cols-2 gap-2">
            <Button to="/qr" icon="qr">
              QR 결제
            </Button>
            <Button to="/places" variant="sky" icon="store">
              가게 보기
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="relative flex flex-col gap-5 overflow-hidden bg-gradient-to-br from-sky-50 via-white to-white p-6">
          <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-sky-100/70" />
          <div className="relative flex flex-col gap-2">
            <span className="w-fit rounded-full bg-white px-3 py-1 text-t13 font-bold text-brand ring-1 ring-sky-100">재난지원금 사용 도우미</span>
            <p className="text-t24 leading-snug font-bold text-ink-strong">
              받은 지원금,
              <br />
              <span className="text-brand">QR 하나로</span> 바로 써요
            </p>
            <p className="text-t15 text-sub">쓸 수 있는 가게와 대피소를 쉽게 찾아 드려요.</p>
          </div>
          <div className="relative grid grid-cols-2 gap-2">
            <Button to="/login">로그인</Button>
            <Button to="/signup" variant="sky">
              회원가입
            </Button>
          </div>
        </Card>
      )}

      {/* 지금 신청할 수 있는 지원금 (내 상황에 맞춰 바로) */}
      <BenefitSuggest s={suggest} />

      {/* ② 종류별 바로가기 */}
      <div className="grid grid-cols-3 gap-2">
        {['MERCHANT', 'PHARMACY', 'SHELTER'].map((k) => {
          const c = placeCategory(k)
          const point = c.tone === 'point'
          return (
            <Link
              key={k}
              to={k === 'SHELTER' ? '/shelters' : `/places?type=${k}`}
              className="flex flex-col items-center gap-2 rounded-[20px] bg-white py-4 shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)] transition-transform active:scale-[0.98]"
            >
              <span className={`grid size-12 place-items-center rounded-full ${point ? 'bg-point-soft text-point' : 'bg-sky-50 text-brand'}`}>
                <Icon name={c.icon} size={26} />
              </span>
              <span className="text-t16 font-bold text-ink">{c.label}</span>
            </Link>
          )
        })}
      </div>

      {/* ③ 말로 찾기 */}
      <VoiceAsk />

      {/* 지원금 목록 (받을 수 있는 · 받은 · 전체) */}
      <Link to="/benefits" className="flex items-center gap-4 rounded-[24px] bg-gradient-to-r from-brand to-sky-400 px-5 py-5 text-white">
        <span className="grid size-12 place-items-center rounded-[16px] bg-white/20">
          <Icon name="search" size={26} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-t18 font-bold">지원금 목록 보기</span>
          <span className="text-t14 text-white/85">받을 수 있는 지원금과 받는 조건을 보여 드려요</span>
        </span>
        <Icon name="chevronRight" size={24} />
      </Link>
      {/* 더 받을 수 있는 지원금 찾아보기 · 내 신청 내역 */}
      <div className="-mt-3 grid grid-cols-2 gap-2">
        <Link to="/benefits/find" className="flex min-h-16 items-center gap-2 rounded-[20px] bg-white px-4 py-3 text-t16 font-bold text-ink ring-1 ring-sky-100 hover:bg-sky-50">
          <Icon name="gift" size={24} className="shrink-0 text-brand" />
          <span className="leading-snug">더 받을 지원금 찾기</span>
        </Link>
        <Link to="/benefits/applied" className="flex min-h-16 items-center gap-2 rounded-[20px] bg-white px-4 py-3 text-t16 font-bold text-ink ring-1 ring-sky-100 hover:bg-sky-50">
          <Icon name="file" size={24} className="shrink-0 text-brand" />
          <span className="leading-snug">내 신청 내역</span>
        </Link>
      </div>

      {/* 지금 쓸 수 있는 곳 */}
      {isLoggedIn && (
        <Section title="지금 쓸 수 있는 곳" action={<MoreLink to="/places" />}>
          <Async state={places} rows={3} empty={<Card className="px-5 py-6 text-center text-t15 text-sub">아직 등록된 곳이 없어요.</Card>}>
            {(d) => (
              <List>
                {d.content.map((p) => {
                  const c = placeCategory(p.type)
                  return (
                    <Row
                      key={p.placeId}
                      to={`/places/${p.placeId}`}
                      icon={c.icon}
                      tone={c.tone === 'point' ? 'point' : c.tone === 'ok' ? 'ok' : 'brand'}
                      title={p.name}
                      desc={[p.typeLabel ?? c.label, p.region].filter(Boolean).join(' · ')}
                    />
                  )
                })}
              </List>
            )}
          </Async>
        </Section>
      )}
    </div>
  )
}
