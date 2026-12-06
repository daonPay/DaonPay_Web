import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { benefitApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date, incomeLabel, shortRegion, won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech } from '../../context/settings'
import { MATCH, findReceived, judge } from '../../lib/benefitMatch'
import { APPLY_METHODS, APPLY_STATUS, myApplied, useApplied } from '../../lib/benefitApply'
import { TOPICS, matchBenefit } from '../../lib/benefitSearch'
import { pickProfile, profileQuery, useBenefitProfile } from '../../lib/benefitProfile'
import { useMyGrants } from '../../lib/myGrants'
import Icon from '../../components/ui/Icon'
import { Button, Empty, ErrorBox, NeedLogin, Screen, SearchBox, Skeleton } from '../../components/ui/kit'
import { GrantCard } from '../my/FundHistoryPage'
import { BenefitCard } from './WelfarePages'

// 지원금 (한 화면에서 모아 보기)
//   맨 위  : 내 지원금 요약 (쓸 수 있는 돈 · 받은 지원금) → 자세한 쓴 내역은 /my/fund
//   탭 ①  받을 수 있는 : 서버 지원사업 + 내 조건(나이·사는 곳·소득 구간) 판정 + 서버 회원 맞춤 추천
//   탭 ②  신청·받은   : 내가 신청한 지원금(이 기기에 기록) + 받은 지원금 건별 (어떤 지원금인지 · 금액 · 받은 날 · 사용 기한)
//   탭 ③  전체        : 모든 지원사업
// '받을 수 있는'·'전체' 탭 위에는 찾기(글자 + 주제 버튼)가 있어요. 이름·설명·대상까지 같이 찾아요.
// 지원금을 누르면 /benefits/:id 에서 받는 조건을 조건별로(기준 · 내 정보 · 결과) 보여 줘요.
const TABS = [
  { key: 'eligible', label: '받을 수 있는' },
  { key: 'received', label: '신청·받은' },
  { key: 'all', label: '전체' },
]

export default function BenefitsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'eligible'
  const setTab = (k) => setParams(k === 'eligible' ? {} : { tab: k }, { replace: true })

  const { isLoggedIn, user } = useAuth()
  const applied = myApplied(useApplied((s) => s.items), user?.userId)
  const appliedIds = new Set(applied.map((a) => a.serviceId))
  // 말로 찾기에서 넘어오면 ?q=찾을 말&topic=주제 로 바로 찾아 둬요
  const [search, setSearch] = useState(() => ({ text: params.get('q') ?? '', topic: params.get('topic') ?? '' }))
  const profile = useBenefitProfile(useShallow(pickProfile))
  const hasAge = profile.age != null
  const query = profileQuery(profile)

  // 받을 수 있는: 사는 곳으로 거른 목록(전국 사업 포함) + 회원 맞춤 추천
  const list = useApi(qk.benefits(query), () => benefitApi.list(query), { enabled: hasAge })
  const rec = useApi(qk.benefitRecommended, () => benefitApi.recommended(), { enabled: isLoggedIn })
  const mine = useMyGrants()
  const grants = mine.data?.grants ?? []

  const recIds = new Set((rec.data ?? []).map((b) => b.serviceId))
  const eligible = (list.data ?? [])
    .map((it) => ({ it, j: judge(profile, it), rec: recIds.has(it.serviceId), received: findReceived(grants, it) }))
    .filter((x) => x.j.result !== 'NOT_ELIGIBLE')
    .sort((a, b) => MATCH[a.j.result].order - MATCH[b.j.result].order || Number(b.rec) - Number(a.rec))
  const likely = eligible.filter((x) => x.j.result === 'LIKELY').length
  const receivedCount = grants.length + (mine.data?.rest > 0 ? 1 : 0)

  const counts = { eligible: hasAge && list.data ? eligible.length : null, received: mine.data ? receivedCount + applied.length : applied.length || null, all: null }

  useScreenSpeech(
    sentences(
      '지원금 화면이에요.',
      mine.data && `지금 쓸 수 있는 돈은 ${won(mine.data.fund.balance)}이에요.`,
      tab === 'eligible' &&
        (!hasAge
          ? '나이를 넣으면 받을 수 있는 지원금을 찾아 드려요.'
          : list.data && `받을 가능성이 높은 지원금은 ${likely}개, 확인이 필요한 지원금은 ${eligible.length - likely}개예요.`),
      tab === 'received' && applied.length > 0 && `신청한 지원금은 ${applied.length}개예요.`,
      tab === 'received' && mine.data && (receivedCount ? `받은 지원금은 ${receivedCount}건이에요.` : '아직 받은 지원금이 없어요.'),
      tab !== 'received' && '찾기 칸에 글자를 넣거나 주제 버튼을 누르면 지원금을 찾을 수 있어요.',
      '위의 탭에서 받을 수 있는 지원금, 신청하거나 받은 지원금, 전체 지원금을 골라 볼 수 있어요. 지원금을 누르면 받는 조건과 신청 방법을 보여 드려요.',
    ),
  )

  return (
    <Screen title="지원금" back>
      {isLoggedIn && <Summary state={mine} />}

      {/* 찾아보기 · 신청 내역 바로가기 */}
      <div className="grid grid-cols-2 gap-2">
        <Link to="/benefits/find" className="flex min-h-14 items-center justify-center gap-2 rounded-[16px] bg-white px-3 text-t16 font-bold text-brand ring-1 ring-sky-100 hover:bg-sky-50">
          <Icon name="search" size={20} /> 지원금 찾아보기
        </Link>
        <Link to="/benefits/applied" className="flex min-h-14 items-center justify-center gap-2 rounded-[16px] bg-white px-3 text-t16 font-bold text-brand ring-1 ring-sky-100 hover:bg-sky-50">
          <Icon name="file" size={20} /> 내 신청 내역{applied.length ? ` ${applied.length}` : ''}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-[18px] bg-white p-1 ring-1 ring-sky-100" role="tablist" aria-label="지원금 나눠 보기">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex min-h-12 flex-wrap items-center justify-center gap-x-1 rounded-[14px] px-1 py-1.5 text-t15 font-bold ${
              tab === t.key ? 'bg-brand text-white' : 'text-sub hover:bg-sky-50'
            }`}
          >
            {t.label}
            {counts[t.key] != null && <span className={tab === t.key ? 'text-white/80' : 'text-mute'}>{counts[t.key]}</span>}
          </button>
        ))}
      </div>

      {tab !== 'received' && <BenefitSearch value={search} onChange={setSearch} />}
      {tab === 'eligible' && (
        <EligibleTab
          profile={profile}
          list={list}
          items={eligible.filter((x) => matchBenefit(x.it, search.text, search.topic))}
          total={eligible.length}
          searching={!!(search.text.trim() || search.topic)}
          rec={rec}
          appliedIds={appliedIds}
          onAll={() => setTab('all')}
        />
      )}
      {tab === 'received' && <ReceivedTab state={mine} applied={applied} onFind={() => setTab('eligible')} />}
      {tab === 'all' && <AllTab profile={profile} grants={grants} recIds={recIds} search={search} appliedIds={appliedIds} />}
    </Screen>
  )
}

// 내 지원금 요약
function Summary({ state }) {
  if (state.loading && !state.data) return <Skeleton rows={1} />
  if (state.error) return null
  const { fund } = state.data
  return (
    <Link to="/my/fund" className="flex items-center gap-4 rounded-[24px] bg-gradient-to-r from-brand to-sky-400 px-5 py-5 text-white">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-t15 text-white/85">지금 쓸 수 있는 돈</span>
        <span className="text-t32 leading-tight font-bold tracking-tight">{won(fund.balance)}</span>
        <span className="text-t14 text-white/85">지금까지 받은 지원금 {won(fund.totalGranted)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/20 px-3 py-1.5 text-t14 font-bold">
        쓴 내역 <Icon name="chevronRight" size={16} />
      </span>
    </Link>
  )
}

// 탭 ① 받을 수 있는 지원금
function EligibleTab({ profile, list, items, total, searching, rec, appliedIds, onAll }) {
  if (profile.age == null)
    return (
      <Empty
        icon="search"
        title="나이를 넣으면 찾아 드려요"
        desc="나이, 사는 곳, 집안 형편으로 받을 수 있는 지원금을 골라 드려요."
        action={
          <Button to="/welfare" icon="user" className="mt-1">
            내 정보 넣기
          </Button>
        }
      />
    )
  const basis = [`만 ${profile.age}세`, profile.region && shortRegion(profile.region), profile.incomeBracket && `형편 ${incomeLabel(profile.incomeBracket)}`]
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-[16px] bg-sky-50 px-4 py-3">
        <span className="min-w-0 text-t15 text-ink">
          <b>{basis}</b> 기준
        </span>
        <Link to="/welfare" className="shrink-0 text-t15 font-bold text-brand">
          조건 바꾸기
        </Link>
      </div>
      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} loginTitle="로그인하면 지원금 목록을 볼 수 있어요" loginDesc="지금은 로그인해야 지원금 목록을 볼 수 있어요." />
      ) : list.loading && !list.data ? (
        <Skeleton rows={3} />
      ) : items.length === 0 ? (
        searching && total > 0 ? (
          <Empty
            icon="search"
            title="찾는 지원금이 받을 수 있는 목록에 없어요"
            desc="다른 말로 찾거나, 전체 지원금에서 찾아보세요."
            action={
              <Button variant="sky" icon="search" className="mt-1" onClick={onAll}>
                전체에서 찾기
              </Button>
            }
          />
        ) : (
          <Empty icon="search" title="받을 수 있는 지원금을 아직 못 찾았어요" desc="조건을 바꾸거나 ‘전체’ 탭에서 찾아보세요." />
        )
      ) : (
        <>
          <p className="-mb-1 px-1 text-t15 text-sub">
            {searching ? `찾은 지원금 ${items.length}개 · ` : ''}받을 가능성 높음 <b className="text-ok">{items.filter((x) => x.j.result === 'LIKELY').length}</b> · 확인 필요{' '}
            <b className="text-warn">{items.filter((x) => x.j.result !== 'LIKELY').length}</b>
          </p>
          <div className="flex flex-col gap-3">
            {items.map(({ it, j, rec: r, received }) => (
              <BenefitCard key={it.serviceId} it={it} j={j} rec={r} received={!!received} applied={appliedIds.has(String(it.serviceId))} />
            ))}
          </div>
        </>
      )}
      <p className="px-1 text-t13 leading-relaxed text-mute">
        {rec.data?.length ? `‘회원 맞춤’은 가입할 때 넣은 정보로 고른 ${rec.data.length}개예요. ` : ''}내 정보와 맞춰 본 결과예요. 정말 받을 수 있는지는 지원금을 주는 곳에서 정해요.
      </p>
    </>
  )
}

// 탭 ② 받은 지원금
function ReceivedTab({ state, applied, onFind }) {
  const { isLoggedIn } = useAuth()
  // 받은 지원금이 어떤 지원사업인지 찾으려고 전체 목록을 같이 써요 (같은 키라 '전체' 탭과 캐시를 나눠 써요)
  const all = useApi(qk.benefits({}), () => benefitApi.list({}), { enabled: isLoggedIn })
  if (!isLoggedIn) return <NeedLogin title="로그인하면 받은 지원금을 볼 수 있어요" desc="어떤 지원금을 언제 얼마 받았는지 보여 드려요." reason="받은 지원금을 보려면 로그인이 필요해요." />
  const appliedBox = applied.length > 0 && <AppliedList applied={applied} />
  if (state.loading && !state.data) return appliedBox || <Skeleton rows={3} />
  if (state.error) return <ErrorBox error={state.error} onRetry={state.reload} />
  const { grants, rest, fund } = state.data
  if (fund.noWallet || (grants.length === 0 && rest === 0))
    return appliedBox ? (
      <>
        {appliedBox}
        <p className="px-1 text-t14 text-sub">아직 받은 지원금은 없어요. 지원금이 들어오면 여기에 바로 보여요.</p>
      </>
    ) : (
      <Empty
        icon="gift"
        title="아직 받은 지원금이 없어요"
        desc="지원금이 들어오면 여기에 바로 보여요."
        action={
          <Button variant="sky" icon="search" className="mt-1" onClick={onFind}>
            받을 수 있는 지원금 보기
          </Button>
        }
      />
    )
  const programs = all.data ?? []
  const programOf = (g) => programs.find((p) => findReceived([g], p))
  return (
    <div className="flex flex-col gap-3">
      {appliedBox}
      {appliedBox && <h2 className="mt-2 px-1 text-t18 font-bold text-ink-strong">받은 지원금</h2>}
      {grants.map((g, i) => {
        const p = programOf(g)
        return <GrantCard key={g.grantId ?? g.id ?? i} g={g} link={p ? { to: `/benefits/${encodeURIComponent(p.serviceId)}`, label: '이 지원금의 받는 조건 보기' } : undefined} />
      })}
      {rest > 0 && <GrantCard g={{ amount: rest, programName: grants.length ? '그 밖에 받은 지원금' : '' }} unknown />}
      {state.data.source === 'device' && grants.length > 0 && (
        <p className="flex gap-1.5 px-1 text-t13 leading-relaxed text-mute">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          지원금 이름과 사용 기한은 관리자가 지급할 때 적은 내용이에요. {grants[0].grantedAt ? `가장 최근에 받은 날은 ${date(grants[0].grantedAt)}이에요.` : ''}
        </p>
      )}
    </div>
  )
}

// 탭 ③ 전체 지원사업 (찾기는 위의 BenefitSearch로)
function AllTab({ profile, grants, recIds, search, appliedIds }) {
  const list = useApi(qk.benefits({}), () => benefitApi.list({}))
  const hasAge = profile.age != null
  const all = list.data ?? []
  const items = all.filter((it) => matchBenefit(it, search.text, search.topic))
  const searching = !!(search.text.trim() || search.topic)
  return list.error ? (
    <ErrorBox error={list.error} onRetry={list.reload} loginTitle="로그인하면 지원금 목록을 볼 수 있어요" loginDesc="지금은 로그인해야 지원금 목록을 볼 수 있어요." />
  ) : list.loading && !list.data ? (
    <Skeleton rows={4} />
  ) : items.length === 0 ? (
    <Empty icon="gift" title="찾는 지원금이 없어요" desc={searching ? '다른 말로 찾거나 주제 버튼을 바꿔 보세요.' : '아직 등록된 지원금이 없어요.'} />
  ) : (
    <>
      <p className="-mb-1 px-1 text-t15 text-sub">{searching ? `찾은 지원금 ${items.length}개 (전체 ${all.length}개)` : `${items.length}개`}</p>
      <div className="flex flex-col gap-3">
        {items.map((it) => (
          <BenefitCard
            key={it.serviceId}
            it={it}
            j={hasAge ? judge(profile, it) : null}
            rec={recIds.has(it.serviceId)}
            received={!!findReceived(grants, it)}
            applied={appliedIds.has(String(it.serviceId))}
          />
        ))}
      </div>
    </>
  )
}

// 찾기: 글자로 찾거나, 주제 버튼을 눌러 찾아요 (이름·설명·대상·기준까지 봐요)
function BenefitSearch({ value, onChange }) {
  return (
    <div className="flex flex-col gap-2.5">
      <SearchBox value={value.text} onChange={(text) => onChange({ ...value, text })} placeholder="지원금 찾기 (예: 산불, 병원비, 집수리)" />
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="주제로 찾기">
        {TOPICS.map((t) => {
          const on = value.topic === t.key
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...value, topic: on ? '' : t.key })}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-t15 font-bold ring-1 ${
                on ? 'bg-brand text-white ring-brand' : 'bg-white text-ink ring-sky-100 hover:bg-sky-50'
              }`}
            >
              <Icon name={t.icon} size={18} /> {t.label}
            </button>
          )
        })}
      </div>
      {(value.text || value.topic) && (
        <button type="button" onClick={() => onChange({ text: '', topic: '' })} className="self-start px-1 text-t14 font-bold text-brand">
          찾기 지우기
        </button>
      )}
    </div>
  )
}

// 신청한 지원금 (이 기기에 기록)
function AppliedList({ applied }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-t18 font-bold text-ink-strong">신청한 지원금 {applied.length}개</h2>
        <Link to="/benefits/applied" className="text-t15 font-bold text-brand">
          전체 보기
        </Link>
      </div>
      {applied.map((a) => (
        <Link key={a.serviceId} to={`/benefits/${encodeURIComponent(a.serviceId)}/apply?view=1`} className="flex items-center gap-3 rounded-[20px] bg-white px-4 py-4 ring-1 ring-sky-100 hover:bg-sky-50/40">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-50 text-brand">
            <Icon name={APPLY_METHODS[a.method]?.icon ?? 'file'} size={22} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-t17 font-bold text-ink-strong">{a.name}</span>
            <span className="text-t14 text-sub">
              {APPLY_STATUS[a.status]?.label} · {date(a.appliedAt)}
              {a.method ? ` · ${APPLY_METHODS[a.method]?.label}` : ''}
            </span>
          </span>
          <Icon name="chevronRight" size={18} className="shrink-0 text-sky-400" />
        </Link>
      ))}
      <p className="px-1 text-t13 leading-relaxed text-mute">신청 결과는 지원금을 주는 곳에서 알려 줘요. 지원금이 들어오면 아래 ‘받은 지원금’과 알림에 보여요.</p>
    </section>
  )
}
