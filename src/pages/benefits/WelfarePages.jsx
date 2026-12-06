import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { benefitApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { REGIONS, date, incomeLabel, shortRegion, won } from '../../api/labels'
import IncomeInput from '../../components/IncomeInput'
import { bracketFromIncome, manText } from '../../lib/income'
import { useAuth } from '../../auth/auth'
import { qk } from '../../api/queryKeys'
import { sentences, useScreenSpeech, useSettings } from '../../context/settings'
import { MATCH, conditionRows, findReceived, judge } from '../../lib/benefitMatch'
import { useMyGrants } from '../../lib/myGrants'
import { useShallow } from 'zustand/react/shallow'
import { pickProfile, profileQuery, useBenefitProfile } from '../../lib/benefitProfile'
import Icon from '../../components/ui/Icon'
import { Button, Card, Choice, Empty, IconBox, Pill, Screen, Skeleton, inputCls } from '../../components/ui/kit'
import { APPLY_METHODS, APPLY_STATUS, appliedOf, useApplied } from '../../lib/benefitApply'
import { amountSentence, expectedOf } from '../../lib/benefitAmount'
import ExpectedAmount from '../../components/ExpectedAmount'

// 받을 수 있는 지원금 찾기
// ① 나이만 넣어도 바로 목록 (나이 기준)  ② '조건 더 넣기'로 성별·세대주·자녀·혼자 사는지까지 → 더 정확하게
// 결과는 셋 중 하나: 받을 가능성 높음 / 확인 필요 / 해당 없음 (최종 판정은 담당 기관)

const AGES = [60, 65, 70, 75, 80]
const QUESTIONS = [
  { key: 'gender', label: '성별', options: [['MALE', '남성'], ['FEMALE', '여성'], [null, '말 안 할래요']] },
  { key: 'householder', label: '집 대표(세대주)인가요?', options: [[true, '네'], [false, '아니요'], [null, '잘 몰라요']] },
  { key: 'hasChildren', label: '자녀가 있나요?', options: [[true, '있어요'], [false, '없어요'], [null, '말 안 할래요']] },
  { key: 'livesAlone', label: '혼자 사세요?', options: [[true, '네'], [false, '아니요'], [null, '말 안 할래요']] },
]
const FILTERS = [
  ['ok', '가능성 높음', 'check'],
  ['check', '확인 필요까지', 'help'],
  ['all', '전체', 'list'],
]

export function BenefitFindPage() {
  const { senior } = useSettings()
  // 여러 값을 한 번에 고를 때는 useShallow로 감싸야 값이 같으면 다시 그리지 않아요
  const profile = useBenefitProfile(useShallow(pickProfile))
  const set = useBenefitProfile((s) => s.setField)
  const [more, setMore] = useState(() => QUESTIONS.some((q) => profile[q.key] != null))
  const [filter, setFilter] = useState('check') // 처음엔 해당 없음만 빼고 보여 줘요

  const { isLoggedIn } = useAuth()
  const hasAge = profile.age != null
  const query = profileQuery(profile)
  // 서버 지원사업 목록 (사는 곳으로 거르면 전국 대상 사업도 함께 와요) + 로그인했으면 서버의 회원 맞춤 추천
  const list = useApi(qk.benefits(query), () => benefitApi.list(query), { enabled: hasAge })
  const rec = useApi(qk.benefitRecommended, () => benefitApi.recommended(), { enabled: isLoggedIn && hasAge })
  const recIds = new Set((rec.data ?? []).map((b) => b.serviceId))
  const items = list.data ?? []

  const judged = items
    .map((it) => ({ it, j: judge(profile, it), rec: recIds.has(it.serviceId) }))
    .sort((a, b) => MATCH[a.j.result].order - MATCH[b.j.result].order)
  const count = (r) => judged.filter((x) => x.j.result === r).length
  const shown = judged.filter((x) => (filter === 'ok' ? x.j.result === 'LIKELY' : filter === 'check' ? x.j.result !== 'NOT_ELIGIBLE' : true))

  useScreenSpeech(
    !hasAge
      ? sentences('받을 수 있는 지원금 찾기 화면이에요.', '먼저 나이를 골라 주세요. 나이에 맞는 지원금을 찾아 드려요.')
      : list.loading
        ? null
        : list.error
          ? '지원금 정보를 아직 불러올 수 없어요.'
          : sentences(
              `만 ${profile.age}세${profile.region ? `, ${shortRegion(profile.region)}` : ''}${profile.monthlyIncome != null ? `, 한 달 소득 ${manText(profile.monthlyIncome)}` : profile.incomeBracket ? `, 형편 ${incomeLabel(profile.incomeBracket)}` : ''} 기준으로 찾았어요.`,
              `받을 가능성이 높은 지원금은 ${count('LIKELY')}개, 확인이 필요한 지원금은 ${count('NEEDS_CHECK')}개예요.`,
              judged[0] && `첫 번째는 ${judged[0].it.serviceName}이에요.`,
              !more && '조건 더 넣기를 누르면 성별, 집 대표인지, 자녀가 있는지까지 맞춰 볼 수 있어요.',
            ),
  )

  return (
    <Screen title="받을 수 있는 지원금" back>
      {/* 내 조건 */}
      <Card className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-3">
          <span className="text-t18 font-bold text-ink-strong">나이 (만)</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="나이 한 살 줄이기"
              onClick={() => set('age', Math.max(1, (profile.age ?? 66) - 1))}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-sky-50 text-t28 font-bold text-brand"
            >
              −
            </button>
            <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                value={profile.age ?? ''}
                placeholder="?"
                onChange={(e) => set('age', e.target.value === '' ? null : Math.min(120, Math.max(1, Number(e.target.value))))}
                aria-label="나이"
                className="w-full max-w-24 min-w-0 bg-transparent text-center text-t44 font-bold text-ink-strong outline-none placeholder:text-sky-200"
              />
              <span className="text-t20 font-bold text-sub">세</span>
            </label>
            <button
              type="button"
              aria-label="나이 한 살 늘리기"
              onClick={() => set('age', Math.min(120, (profile.age ?? 64) + 1))}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-sky-50 text-brand"
            >
              <Icon name="plus" size={28} />
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {AGES.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => set('age', a)}
                className={`h-11 rounded-[12px] text-t16 font-bold ${profile.age === a ? 'bg-brand text-white' : 'bg-sky-50 text-brand'}`}
              >
                {a}세
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-t16 font-bold text-ink">사는 곳</span>
          <select
            value={profile.region ?? ''}
            onChange={(e) => set('region', e.target.value || null)}
            className={`${inputCls} select-arrow`}
            aria-label="사는 곳"
          >
            <option value="">고르지 않음 (전국 사업만 정확해요)</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <IncomeEdit profile={profile} big={senior} />

        {more ? (
          QUESTIONS.map((q) => (
            <div key={q.key} className="flex flex-col gap-2">
              <span className="text-t16 font-bold text-ink">{q.label}</span>
              <div className="grid grid-cols-3 gap-2">
                {q.options.map(([v, label]) => (
                  <Choice key={label} on={profile[q.key] === v} onClick={() => set(q.key, v)} className={senior ? '!text-t17' : '!text-t15'}>
                    {label}
                  </Choice>
                ))}
              </div>
            </div>
          ))
        ) : (
          <button
            type="button"
            onClick={() => setMore(true)}
            className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-sky-50 text-t17 font-bold text-brand"
          >
            <Icon name="plus" size={22} /> 조건 더 넣기 (성별·집 대표·자녀)
          </button>
        )}
        <p className="flex gap-1.5 text-t13 leading-relaxed text-mute">
          <Icon name="info" size={16} className="mt-0.5" />
          넣은 내용은 이 휴대폰에만 남아요. 형편은 대략만 고르면 돼요. 버는 돈이나 재산을 정확히 묻지 않아서, 그런 기준이 있는 지원금은 ‘확인 필요’로 보여요.
        </p>
      </Card>

      {/* 결과 */}
      {!hasAge ? (
        <Empty icon="search" title="나이를 먼저 골라 주세요" desc="나이에 맞는 지원금부터 찾아 드려요." />
      ) : list.error ? (
        <Empty
          icon="alert"
          title="지원금 정보를 아직 불러올 수 없어요"
          desc={
            list.error.needsLogin
              ? '지금은 로그인해야 지원금 목록을 볼 수 있어요.'
              : list.error.status === 404 || list.error.status >= 500
                ? '지원금 조회 서버를 준비하고 있어요. 잠시 후 다시 봐 주세요.'
                : list.error.message
          }
          action={
            <Button variant="sky" size="md" icon="refresh" onClick={list.reload}>
              다시 불러오기
            </Button>
          }
        />
      ) : list.loading ? (
        <Skeleton rows={4} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-[16px] bg-white p-1 ring-1 ring-sky-100" role="tablist" aria-label="결과 나눠 보기">
            {FILTERS.map(([k, label]) => {
              const n = k === 'ok' ? count('LIKELY') : k === 'check' ? count('LIKELY') + count('NEEDS_CHECK') : judged.length
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => setFilter(k)}
                  className={`flex h-12 items-center justify-center gap-1 rounded-[12px] text-t15 font-bold ${filter === k ? 'bg-brand text-white' : 'text-sub'}`}
                >
                  {label}
                  <span className={filter === k ? 'text-white/80' : 'text-mute'}>{n}</span>
                </button>
              )
            })}
          </div>
          {shown.length === 0 ? (
            <Empty
              icon="search"
              title={filter === 'ok' ? '받을 가능성이 높은 지원금이 아직 없어요' : '찾은 지원금이 없어요'}
              desc={filter === 'ok' ? '‘확인 필요’를 눌러 보세요. 조건을 더 넣으면 더 정확해져요.' : '나이를 바꿔 보세요.'}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {shown.map(({ it, j, rec }) => (
                <BenefitCard key={it.serviceId} it={it} j={j} rec={rec} />
              ))}
            </div>
          )}
          <p className="px-1 text-t13 leading-relaxed text-mute">
            {rec.data?.length ? `‘회원 맞춤’은 가입할 때 넣은 나이·사는 곳·집안 형편으로 고른 ${rec.data.length}개예요. ` : ''}
            정말 받을 수 있는지는 지원금을 주는 곳에서 정해요.
          </p>
        </>
      )}
    </Screen>
  )
}

export function MatchPill({ result, big }) {
  const m = MATCH[result]
  return (
    <Pill tone={m.tone} className={`gap-1 ${big ? '!px-3.5 !py-1.5 !text-t15' : ''}`}>
      <Icon name={m.icon} size={big ? 16 : 14} />
      {m.label}
    </Pill>
  )
}

// 지원금 한 장 (목록) — j: 판정 결과(없으면 표시 안 함), rec: 회원 맞춤, received: 이미 받은 지원금
export function BenefitCard({ it, j, rec, received, applied }) {
  const profile = useBenefitProfile(useShallow(pickProfile))
  const e = expectedOf(it, profile)
  return (
    <Link to={`/benefits/${encodeURIComponent(it.serviceId)}`} className="group">
      <Card className={`flex flex-col gap-2.5 p-5 transition-colors group-hover:bg-sky-50/40 ${j?.result === 'NOT_ELIGIBLE' ? 'opacity-60' : ''}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {received && (
            <Pill tone="brand" className="gap-1">
              <Icon name="gift" size={14} /> 받은 지원금
            </Pill>
          )}
          {applied && !received && (
            <Pill tone="ok" className="gap-1">
              <Icon name="check" size={14} /> 신청함
            </Pill>
          )}
          {j && <MatchPill result={j.result} />}
          {rec && <Pill tone="brand">회원 맞춤</Pill>}
          {it.supportType && <Pill tone="sky">{it.supportType}</Pill>}
        </div>
        <span className="text-t18 leading-snug font-bold text-ink-strong">{it.serviceName}</span>
        {it.summary && <span className="line-clamp-2 text-t15 leading-relaxed text-sub">{it.summary}</span>}
        <ExpectedAmount e={e} compact />
        <span className="flex items-center justify-between gap-2 text-t14 text-mute">
          <span className="truncate">{[it.agency, it.deadline].filter(Boolean).join(' · ')}</span>
          <Icon name="chevronRight" size={18} className="shrink-0 text-sky-400" />
        </span>
      </Card>
    </Link>
  )
}

// 지원금 상세
export function BenefitInfoPage() {
  const { id } = useParams()
  const { speak } = useSettings()
  const profile = useBenefitProfile(useShallow(pickProfile))
  const d = useApi(qk.benefit(id), () => benefitApi.get(id))
  const it = d.data
  const j = it ? judge(profile, it) : null
  const rows = it ? conditionRows(profile, it.conditions) : []
  const mine = useMyGrants()
  const received = it ? findReceived(mine.data?.grants, it) : null
  const { user } = useAuth()
  const items = useApplied((s) => s.items)
  const applied = it ? appliedOf(items, user?.userId, it.serviceId) : null

  // 받는 조건은 아래 '받는 조건' 표로 보여 줘요. 서버가 대상 설명 글(target)을 주면 그것도 함께 보여 줘요.
  const who = it?.target ?? ''
  const SECTIONS = it
    ? [
        ['누가 받나요', who],
        ['무엇을 받나요', it.content],
        ['뽑는 기준', it.criteria],
        ['신청 방법', it.applyMethod],
        ['신청 기한', it.deadline],
        ['필요한 서류', it.documents],
        ['신청하는 곳', it.receptionAgency],
        ['문의', it.contact],
      ].filter(([, v]) => v)
    : []
  const phone = it?.contact?.match(/\d{2,4}-\d{3,4}-\d{4}|\b1\d{2,3}(-\d{4})?\b/)?.[0]
  const applyUrl = it?.onlineUrl || it?.detailUrl

  const readAll = () =>
    it &&
    speak(
      sentences(
        `${it.serviceName}이에요.`,
        received && `이미 받은 지원금이에요. ${won(received.amount)}을 받았어요.`,
        j && `${MATCH[j.result].label}이에요.`,
        amountSentence(expectedOf(it, profile), true),
        ...rows.map((r) => `${r.label}은 ${r.rule}이에요. ${r.status === 'ok' ? '맞아요.' : r.status === 'fail' ? '맞지 않아요.' : '확인이 필요해요.'}`),
        ...SECTIONS.slice(0, 4).map(([t, v]) => `${t}. ${v}`),
      ),
    )

  useScreenSpeech(
    it
      ? sentences(
          `${it.serviceName} 지원금이에요.`,
          received && '이미 받은 지원금이에요.',
          !received && applied && (applied.status === 'READY' ? '신청서를 만들어 두었어요. 아직 내지 않았어요.' : `${date(applied.appliedAt)}에 신청했어요. 결과를 기다리는 중이에요.`),
          j && `${MATCH[j.result].label}이에요.`,
          amountSentence(expectedOf(it, profile)),
          rows.length > 0 && `받는 조건은 ${rows.length}가지예요.`,
          it.summary,
          '전체 읽어 주기 버튼을 누르면 자세한 내용을 읽어 드려요.',
          !received && !applied && '맨 아래 신청하기 버튼을 누르면 신청하는 방법을 한 단계씩 알려 드리고 신청서도 만들어 드려요.',
        )
      : null,
  )

  return (
    <Screen title="지원금 자세히" back>
      {d.loading && !it ? (
        <Skeleton rows={4} />
      ) : d.error ? (
        <Empty icon="alert" title="지원금 정보를 불러오지 못했어요" desc={d.error.message} />
      ) : (
        it && (
          <>
            {received && <ReceivedBanner g={received} />}
            {!received && applied && <AppliedBanner a={applied} />}
            <Card className="flex flex-col gap-3 p-5">
              <div className="flex flex-wrap gap-1.5">
                <MatchPill result={j.result} big />
                {it.supportType && <Pill tone="sky">{it.supportType}</Pill>}
              </div>
              <h2 className="text-t24 leading-snug font-bold text-ink-strong">{it.serviceName}</h2>
              {(it.purpose || it.summary) && <p className="text-t16 leading-relaxed text-ink">{it.purpose || it.summary}</p>}
              <p className="text-t14 text-sub">{it.agency}</p>
              <ExpectedAmount e={expectedOf(it, profile)} />
              <Button variant="sky" size="md" icon="volume" onClick={readAll} data-no-speak className="self-start">
                전체 읽어 주기
              </Button>
            </Card>

            {/* 받는 조건: 조건마다 기준 · 내 정보 · 결과 */}
            <ConditionTable rows={rows} />

            {SECTIONS.map(([t, v]) => (
              <Card key={t} className="flex flex-col gap-2 p-5">
                <h2 className="text-t17 font-bold text-ink-strong">{t}</h2>
                <p className="text-t16 leading-relaxed whitespace-pre-line text-ink">{v}</p>
              </Card>
            ))}

            <div className="flex flex-col gap-2">
              {!received && (
                <Button icon="file" to={`/benefits/${encodeURIComponent(it.serviceId)}/apply${applied ? '?view=1' : ''}`}>
                  {applied ? (applied.status === 'READY' ? '신청서 보기 · 마저 신청하기' : '내 신청서 보기') : '신청하기'}
                </Button>
              )}
              {applyUrl && (
                <a href={applyUrl} target="_blank" rel="noreferrer" className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-sky-50 text-t17 font-bold text-brand">
                  <Icon name="external" size={22} /> 공식 안내 보기
                </a>
              )}
              {phone && (
                <a href={`tel:${phone}`} className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-sky-50 text-t17 font-bold text-brand">
                  <Icon name="phone" size={22} /> {phone} 전화로 묻기
                </a>
              )}
            </div>
          </>
        )
      )}
    </Screen>
  )
}

const STATUS = {
  ok: { label: '맞아요', icon: 'check', tone: 'ok' },
  fail: { label: '안 맞아요', icon: 'x', tone: 'danger' },
  missing: { label: '확인 필요', icon: 'help', tone: 'warn' },
}

// 받는 조건 표: 한 조건씩 카드 한 줄 (좁은 화면·큰 글씨에서도 안 깨지게 표 대신 줄 단위로)
export function ConditionTable({ rows }) {
  const missing = rows.some((r) => r.status === 'missing' && ['age', 'region', 'income', 'gender', 'household', 'householder', 'children'].includes(r.key))
  return (
    <Card className="flex flex-col gap-1 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-t18 font-bold text-ink-strong">받는 조건</h2>
        {rows.length > 0 && (
          <span className="text-t14 text-sub">
            {rows.length}가지 중 <b className="text-ok">{rows.filter((r) => r.status === 'ok').length}가지</b> 맞아요
          </span>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="pt-2 text-t16 leading-relaxed text-ink">따로 정해진 조건이 없어요. 자세한 내용은 지원금을 주는 곳에 물어보세요.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-sky-50">
          {rows.map((r) => {
            const st = STATUS[r.status]
            return (
              <li key={r.key} className="flex items-center gap-3 py-3.5">
                <IconBox name={st.icon} tone={st.tone} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-t14 font-bold text-sub">{r.label}</span>
                  <span className="text-t17 leading-snug font-bold text-ink-strong">{r.rule}</span>
                  <span className="text-t14 text-sub">내 정보: {r.mine}</span>
                </div>
                <Pill tone={st.tone} className="shrink-0">
                  {st.label}
                </Pill>
              </li>
            )
          })}
        </ul>
      )}
      {missing && (
        <Link to="/welfare" className="mt-1 flex h-12 items-center justify-center gap-1.5 rounded-[14px] bg-sky-50 text-t16 font-bold text-brand">
          <Icon name="user" size={20} /> 내 정보 넣고 다시 맞춰 보기
        </Link>
      )}
      <p className="pt-2 text-t13 leading-relaxed text-mute">내 정보와 맞춰 본 결과예요. 정말 받을 수 있는지는 지원금을 주는 곳에서 정해요.</p>
    </Card>
  )
}

// 이미 신청한 지원금
function AppliedBanner({ a }) {
  const ready = a.status === 'READY'
  return (
    <Link to="/benefits/applied" className={`flex items-center gap-3 rounded-[20px] px-5 py-4 ${ready ? 'bg-warn-soft' : 'bg-ok-soft'}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-[14px] bg-white ${ready ? 'text-warn' : 'text-ok'}`}>
        <Icon name={ready ? 'file' : 'check'} size={24} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-t17 font-bold ${ready ? 'text-warn' : 'text-ok'}`}>{APPLY_STATUS[a.status].label}</span>
        <span className="text-t14 text-ink">
          {date(a.appliedAt)}
          {a.method ? ` · ${APPLY_METHODS[a.method]?.label}` : ''} · {APPLY_STATUS[a.status].desc}
        </span>
      </span>
      <Icon name="chevronRight" size={22} className="text-sky-400" />
    </Link>
  )
}

function ReceivedBanner({ g }) {
  return (
    <Link to="/benefits?tab=received" className="flex items-center gap-3 rounded-[20px] bg-brand px-5 py-4 text-white">
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white/20">
        <Icon name="gift" size={24} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-t17 font-bold">이미 받은 지원금이에요</span>
        <span className="text-t14 text-white/85">
          {won(g.amount)} 받음{g.grantedAt ? ` · ${date(g.grantedAt)}` : ''}
          {g.expiresAt ? ` · ${date(g.expiresAt)}까지 사용` : ''}
        </span>
      </span>
      <Icon name="chevronRight" size={22} />
    </Link>
  )
}

// 조건 넣기의 한 달 소득 칸 (고치면 소득 구간도 같이 바뀌어요)
function IncomeEdit({ profile, big }) {
  const [income, setIncomeText] = useState(() => ({ man: profile.monthlyIncome != null ? String(Math.round(profile.monthlyIncome / 10_000)) : '', size: profile.householdSize ?? null }))
  return (
    <IncomeInput
      big={big}
      value={income}
      onChange={(next) => {
        setIncomeText(next)
        const won = next.man === '' ? null : Number(next.man) * 10_000
        const r = bracketFromIncome(won, next.size)
        if (r) useBenefitProfile.getState().setIncome(won, next.size, r.bracket)
      }}
    />
  )
}
