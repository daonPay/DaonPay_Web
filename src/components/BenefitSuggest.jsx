import { Link } from 'react-router-dom'
import { suggestSentence } from '../lib/benefitSuggest'
import { useSettings } from '../context/settings'
import Icon from './ui/Icon'
import { Button } from './ui/kit'
import { MatchPill } from '../pages/benefits/WelfarePages'
import { expectedOf } from '../lib/benefitAmount'
import ExpectedAmount from './ExpectedAmount'

// 홈: "지금 신청할 수 있는 지원금" (찾지 않아도 내 상황에 맞는 걸 바로 보여 줘요)
// s: useBenefitSuggestions() 결과, big: 쉬운 화면(더 큰 글씨·버튼)
export default function BenefitSuggest({ s, big = false, max = 2 }) {
  const { speak } = useSettings()
  if (!s.isLoggedIn) return null
  const card = `flex flex-col gap-3 rounded-[28px] bg-white ${big ? 'p-6' : 'p-5'} shadow-[0_2px_4px_rgba(31,99,224,0.05),0_10px_28px_rgba(31,99,224,0.09)]`

  if (s.loading)
    return (
      <section className={card} aria-busy="true">
        <span className="h-6 w-48 animate-pulse rounded-[10px] bg-sky-50" />
        <span className="h-20 animate-pulse rounded-[18px] bg-sky-50" />
      </section>
    )
  if (s.error) return null

  // 아직 내 정보를 모르고 추천도 없으면: 알려 달라고 해요
  if (!s.items.length && !s.hasAge)
    return (
      <Link to="/benefits/find" className={`${card} !flex-row items-center gap-4`}>
        <span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-sky-50 text-brand">
          <Icon name="gift" size={30} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={`${big ? 'text-t20' : 'text-t17'} font-bold text-ink-strong`}>신청할 수 있는 지원금이 있는지 볼까요?</span>
          <span className={`${big ? 'text-t16' : 'text-t14'} text-sub`}>나이와 사는 곳만 알려 주시면 바로 찾아 드려요</span>
        </span>
        <Icon name="chevronRight" size={24} className="text-sky-400" />
      </Link>
    )
  if (!s.items.length) return null

  const shown = s.items.slice(0, max)
  const rest = s.items.length - shown.length
  return (
    <section className={`${card} ring-2 ring-brand/25`} aria-label="지금 신청할 수 있는 지원금">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className={`flex items-center gap-1.5 ${big ? 'text-t16' : 'text-t14'} font-bold text-brand`}>
            <Icon name="gift" size={big ? 22 : 18} /> 내 상황에 맞춰 찾았어요
          </span>
          <h2 className={`${big ? 'text-t24' : 'text-t20'} leading-snug font-bold text-ink-strong`}>
            지금 신청할 수 있는 지원금 <span className="text-brand">{s.items.length}개</span>
          </h2>
        </div>
        <button
          type="button"
          data-no-speak
          aria-label="지원금 소리로 듣기"
          onClick={() => speak(suggestSentence(s))}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-50 text-brand"
        >
          <Icon name="volume" size={22} />
        </button>
      </div>

      <ul className="flex flex-col gap-2">
        {shown.map(({ it, j, rec }) => (
          <li key={it.serviceId} className="flex flex-col gap-2.5 rounded-[20px] bg-sky-50/60 p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {j ? <MatchPill result={j.result} /> : null}
              {rec && <span className="rounded-full bg-white px-2.5 py-0.5 text-t13 font-bold text-brand">회원 맞춤</span>}
            </div>
            <Link to={`/benefits/${encodeURIComponent(it.serviceId)}`} className={`${big ? 'text-t20' : 'text-t17'} leading-snug font-bold text-ink-strong hover:text-brand`}>
              {it.serviceName}
            </Link>
            {it.summary && <p className={`line-clamp-2 ${big ? 'text-t16' : 'text-t14'} leading-relaxed text-sub`}>{it.summary}</p>}
            <ExpectedAmount e={expectedOf(it, s.profile)} compact big={big} />
            <Button to={`/benefits/${encodeURIComponent(it.serviceId)}/apply`} icon="file" size={big ? 'lg' : 'md'}>
              신청하기
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/benefits" className={`flex items-center gap-1 ${big ? 'text-t17' : 'text-t15'} font-bold text-brand`}>
          {rest > 0 ? `${rest}개 더 보기` : '지원금 전체 보기'} <Icon name="chevronRight" size={18} />
        </Link>
        {s.readyCount > 0 && (
          <Link to="/benefits/applied" className={`${big ? 'text-t16' : 'text-t14'} font-bold text-warn`}>
            아직 안 낸 신청서 {s.readyCount}개
          </Link>
        )}
      </div>
    </section>
  )
}
