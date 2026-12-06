import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fundApi, whitelistApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { date, daysLeft, disasterType, won } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech } from '../../context/settings'
import { readFundLog } from '../../lib/fundLog'
import { readGrantInfo } from '../../lib/grantInfo'
import { useShallow } from 'zustand/react/shallow'
import ApplicationCard from '../../components/ApplicationCard'
import { applyStateText, myApplied, useApplied } from '../../lib/benefitApply'
import { findReceived } from '../../lib/benefitMatch'
import { pickProfile, useBenefitProfile } from '../../lib/benefitProfile'
import Icon from '../../components/ui/Icon'
import { Button, Card, Chips, Empty, ErrorBox, IconBox, InfoRows, List, NeedLogin, Pill, Row, Screen, Section, Skeleton } from '../../components/ui/kit'

// 내역 한 줄의 종류
const KIND = {
  GRANT: { label: '지원금 받음', icon: 'gift', tone: 'brand', sign: '+' },
  PAYMENT: { label: '지원금 사용', icon: 'qr', tone: 'sky', sign: '-' },
  REFUND: { label: '결제 취소로 돌려받음', icon: 'refresh', tone: 'ok', sign: '+' },
  ADJUSTMENT: { label: '잔액 조정', icon: 'info', tone: 'gray', sign: '' },
}
const FROM_SERVER = { SUPPORT_PAYMENT: 'GRANT', PAYMENT: 'PAYMENT', REFUND: 'REFUND', ADJUSTMENT: 'ADJUSTMENT' }

const FILTERS = [
  ['all', '전체', 'list'],
  ['in', '받은 돈', 'gift'],
  ['out', '쓴 돈', 'qr'],
]
const isIn = (t) => t === 'GRANT' || t === 'REFUND'

// 서버 내역 API가 있으면 그걸 쓰고, 아직 없으면 이 기기에 남긴 기록을 보여 줘요.
async function loadHistory(userId) {
  const fund = await fundApi.me()
  const uid = fund.userId ?? userId
  const [grants, placeCount] = await Promise.all([
    // 어떤 지원금인지: 서버 → 없으면 관리자가 이 브라우저에서 지급하며 적은 내용
    fundApi.grants().then(
      (g) => ({ list: Array.isArray(g) ? g : (g?.content ?? []), source: 'server' }),
      () => ({ list: readGrantInfo(uid), source: 'device' }),
    ),
    whitelistApi.list({ page: 0, size: 1 }).then(
      (p) => p?.totalElements ?? p?.content?.length ?? null,
      () => null,
    ),
  ])
  const more = { grants, placeCount }
  try {
    const page = await fundApi.transactions({ size: 100 })
    const items = (page?.content ?? []).map((t) => ({
      id: t.transactionId,
      type: FROM_SERVER[t.transactionType] ?? 'ADJUSTMENT',
      amount: Math.abs(Number(t.amount) || 0),
      balanceAfter: t.balanceAfter,
      at: t.createdAt,
    }))
    return { fund, items, source: 'server', ...more }
  } catch (e) {
    if (e?.needsLogin) throw e
    return { fund, items: readFundLog(uid), source: 'device', ...more }
  }
}

function dayLabel(iso) {
  const d = new Date(iso)
  const today = new Date()
  const y = new Date(today)
  y.setDate(today.getDate() - 1)
  const same = (a, b) => a.toDateString() === b.toDateString()
  if (same(d, today)) return '오늘'
  if (same(d, y)) return '어제'
  return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })
}
const timeLabel = (iso) => new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })

export function FundHistoryPage() {
  const { isLoggedIn, user } = useAuth()
  const [filter, setFilter] = useState('all')
  const state = useApi(qk.fundHistory, () => loadHistory(user?.userId), { enabled: isLoggedIn })
  const { data } = state

  const fund = data?.fund
  const total = fund?.totalGranted ?? 0
  const balance = fund?.balance ?? 0
  const used = Math.max(0, total - balance)
  const all = data?.items ?? []
  const items = all.filter((it) => (filter === 'all' ? true : filter === 'in' ? isIn(it.type) : !isIn(it.type)))
  const last = all[0]
  const grants = data?.grants?.list ?? []
  const grantSum = grants.reduce((n, g) => n + (Number(g.amount) || 0), 0)
  // 내가 넣은 지원금 신청 (아직 안 받은 것 먼저)
  const profile = useBenefitProfile(useShallow(pickProfile))
  const applications = myApplied(
    useApplied((st) => st.items),
    user?.userId,
  )
    .map((a) => ({ a, got: findReceived(grants, { serviceId: a.serviceId, serviceName: a.name }) }))
    .sort((x, y) => Number(!!x.got) - Number(!!y.got))
  const soonest = grants
    .map((g) => g.expiresAt)
    .filter((d) => d && daysLeft(d) >= 0)
    .sort()[0]

  useScreenSpeech(
    !isLoggedIn || !data
      ? null
      : sentences(
          '내 지원금 화면이에요.',
          fund.noWallet
            ? '아직 받은 지원금이 없어요.'
            : `지금까지 받은 지원금은 ${won(total)}, 쓴 돈은 ${won(used)}, 남은 돈은 ${won(balance)}이에요.`,
          grants.length > 0 &&
            `받은 지원금은 ${grants
              .slice(0, 3)
              .map((g) => `${g.programName || '재난지원금'} ${won(g.amount)}`)
              .join(', ')}이에요.`,
          soonest && `${date(soonest)}까지 쓸 수 있어요.`,
          applications.length > 0 &&
            `신청한 지원금은 ${applications.length}개예요. ${applications
              .slice(0, 3)
              .map(({ a, got }) => `${a.name}은 ${applyStateText(a, got)}`)
              .join('. ')}.`,
          applications.length > 0 && '신청서 내용 보기를 누르면 자세한 내용을, 수정하기를 누르면 신청서를 고칠 수 있어요.',
          data.placeCount > 0 && `지원금을 쓸 수 있는 곳은 ${data.placeCount}곳이에요.`,
          last && `가장 최근 내역은 ${dayLabel(last.at)} ${timeLabel(last.at)}, ${KIND[last.type]?.label} ${won(last.amount)}이에요.`,
          all.length > 0 && '받은 돈과 쓴 돈 버튼을 누르면 나눠서 볼 수 있어요.',
        ),
  )

  if (!isLoggedIn)
    return (
      <Screen title="내 지원금" back>
        <NeedLogin title="로그인하면 내 지원금을 볼 수 있어요" desc="어떤 지원금을 받았는지, 어디에 썼는지 한눈에 보여 드려요." reason="지원금 정보를 보려면 로그인이 필요해요." />
      </Screen>
    )

  return (
    <Screen title="내 지원금" back>
      {state.loading && !data ? (
        <Skeleton rows={4} />
      ) : state.error ? (
        <ErrorBox error={state.error} onRetry={state.reload} />
      ) : (
        <>
          {/* 요약: 받은 돈 · 쓴 돈 · 남은 돈 */}
          <Card className="flex flex-col gap-4 p-5">
            <div className="flex flex-col gap-1">
              <span className="text-t15 text-sub">지금 쓸 수 있는 돈</span>
              <span className="text-t40 leading-tight font-bold tracking-tight text-ink-strong">{won(balance)}</span>
            </div>
            {total > 0 && (
              <div className="h-2.5 overflow-hidden rounded-full bg-sky-50" aria-hidden="true">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-brand" style={{ width: `${Math.min(100, (balance / total) * 100)}%` }} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.5 rounded-[16px] bg-sky-50 px-4 py-3">
                <span className="flex items-center gap-1 text-t14 text-sub">
                  <Icon name="gift" size={16} /> 받은 지원금
                </span>
                <span className="text-t18 font-bold text-brand">{won(total)}</span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-[16px] bg-surface px-4 py-3">
                <span className="flex items-center gap-1 text-t14 text-sub">
                  <Icon name="qr" size={16} /> 쓴 돈
                </span>
                <span className="text-t18 font-bold text-ink-strong">{won(used)}</span>
              </div>
            </div>
          </Card>

          {/* 어떤 지원금인지 */}
          {!fund.noWallet && (
            <Section title="받은 지원금">
              {grants.map((g, i) => (
                <GrantCard key={g.grantId ?? g.id ?? i} g={g} />
              ))}
              {/* 정보 없이 받은 금액 (관리자가 내용을 적지 않았거나 다른 곳에서 지급) */}
              {total - grantSum > 0 && <GrantCard g={{ amount: total - grantSum, programName: grants.length ? '그 밖에 받은 지원금' : '' }} unknown />}
            </Section>
          )}

          {/* 내가 넣은 지원금 신청 */}
          <Section title="내가 신청한 지원금" action={applications.length > 0 && <Link to="/benefits/applied" className="text-t14 font-bold text-brand">모두 보기</Link>}>
            {applications.length ? (
              applications.map(({ a, got }, i) => <ApplicationCard key={a.serviceId} a={a} got={got} profile={profile} defaultOpen={i === 0} />)
            ) : (
              <Card className="flex flex-col items-center gap-3 px-5 py-6 text-center">
                <p className="text-t16 text-sub">아직 신청한 지원금이 없어요.</p>
                <Button to="/benefits/find" variant="sky" size="md" icon="search">
                  받을 수 있는 지원금 찾기
                </Button>
              </Card>
            )}
          </Section>

          {/* 쓰는 방법 */}
          {!fund.noWallet && (
            <Section title="이렇게 쓸 수 있어요">
              <List>
                <Row to="/qr" icon="qr" title="가게에서 QR 결제" desc="금액을 넣고 QR을 보여 주면 바로 결제돼요" />
                <Row
                  to="/places"
                  icon="store"
                  tone="sky"
                  title="쓸 수 있는 곳"
                  desc={data.placeCount ? `다온페이에 등록된 가게·약국 ${data.placeCount}곳` : '다온페이에 등록된 가게·약국'}
                />
                {soonest && <Row icon="clock" tone="point" title={`${date(soonest)}까지 사용`} desc={expiryText(soonest)} />}
              </List>
            </Section>
          )}

          {all.length > 0 && <h2 className="-mb-2 px-1 text-t18 font-bold text-ink-strong">쓴 내역 · 받은 내역</h2>}
          {all.length > 0 && <Chips items={FILTERS} value={filter} onChange={setFilter} />}

          {items.length === 0 ? (
            <Empty
              icon={filter === 'out' ? 'qr' : 'gift'}
              title={fund.noWallet ? '아직 받은 지원금이 없어요' : filter === 'out' ? '아직 쓴 내역이 없어요' : '아직 내역이 없어요'}
              desc={fund.noWallet ? '지원금이 들어오면 여기에 바로 보여요.' : '가게에서 QR로 결제하면 여기에 남아요.'}
              action={
                !fund.noWallet && (
                  <Button to="/qr" icon="qr" className="mt-1">
                    QR 결제하기
                  </Button>
                )
              }
            />
          ) : (
            <HistoryList items={items} grants={grants} />
          )}

          {data.source === 'device' && all.length > 0 && (
            <p className="flex gap-1.5 px-1 text-t13 leading-relaxed text-mute">
              <Icon name="info" size={16} className="mt-0.5 shrink-0" />
              이 휴대폰에서 잔액을 확인할 때마다 달라진 금액을 기록했어요. 다른 기기에서 쓴 내역은 이 휴대폰에서 잔액을 다시 볼 때 함께 남아요.
            </p>
          )}
        </>
      )}
    </Screen>
  )
}

function HistoryList({ items, grants }) {
  // 날짜별로 묶어요 (최신이 위)
  const groups = []
  for (const it of items) {
    const label = dayLabel(it.at)
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] })
    groups.at(-1).items.push(it)
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <section key={g.label} className="flex flex-col gap-2">
          <h2 className="px-1 text-t15 font-bold text-sub">{g.label}</h2>
          <Card className="divide-y divide-sky-50">
            {g.items.map((it) => {
              const k = KIND[it.type] ?? KIND.ADJUSTMENT
              const plus = k.sign === '+' || (k.sign === '' && it.amount > 0)
              const named = it.type === 'GRANT' && !it.first ? grants.find((g) => g.amount === it.amount)?.programName : null
              const title = it.first ? (it.type === 'GRANT' ? '그동안 받은 지원금' : '그동안 쓴 지원금') : named || k.label
              return (
                <div key={it.id} className="flex items-center gap-3 px-4 py-4">
                  <IconBox name={k.icon} tone={k.tone} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-t16 font-bold text-ink">{title}</span>
                    <span className="text-t14 text-sub">{timeLabel(it.at)}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className={`text-t17 font-bold whitespace-nowrap ${plus ? 'text-brand' : 'text-ink-strong'}`}>
                      {plus ? '+' : '-'}
                      {won(Math.abs(it.amount))}
                    </span>
                    {it.balanceAfter != null && <span className="text-t13 whitespace-nowrap text-mute">남은 돈 {won(it.balanceAfter)}</span>}
                  </div>
                </div>
              )
            })}
          </Card>
        </section>
      ))}
    </div>
  )
}

function expiryText(iso) {
  const left = daysLeft(iso)
  if (left == null) return ''
  if (left < 0) return '사용 기한이 지났어요'
  if (left === 0) return '오늘까지 쓸 수 있어요'
  return `${left}일 남았어요`
}

// 지원금 한 건: 이름 · 재난 종류 · 금액 · 기관 · 받은 날 · 사용 기한 · 안내
// link: { to, label } → 맨 아래에 '이 지원금의 조건 보기' 같은 링크 (지원금 화면에서 써요)
export function GrantCard({ g, unknown = false, link }) {
  const d = g.disasterType ? disasterType(g.disasterType) : null
  const left = daysLeft(g.expiresAt)
  const tone = left == null ? null : left < 0 ? 'gray' : left <= 7 ? 'danger' : 'ok'
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <IconBox name={d?.icon ?? 'gift'} tone={d ? 'point' : 'brand'} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-t18 leading-snug font-bold text-ink-strong">{g.programName || '재난지원금'}</span>
          <div className="flex flex-wrap gap-1.5">
            {d && <Pill tone="point">{d.label}</Pill>}
            {tone && <Pill tone={tone}>{left < 0 ? '기한 지남' : left === 0 ? '오늘까지' : `${left}일 남음`}</Pill>}
          </div>
        </div>
      </div>
      <p className="text-t32 leading-none font-bold tracking-tight text-brand">{won(g.amount)}</p>
      {!unknown && (
        <InfoRows
          rows={[
            ['주는 곳', g.organization],
            ['받은 날', g.grantedAt && date(g.grantedAt)],
            ['사용 기한', g.expiresAt && `${date(g.expiresAt)}까지`],
          ]}
        />
      )}
      {g.memo && (
        <p className="flex gap-2 rounded-[16px] bg-sky-50 px-4 py-3 text-t15 leading-relaxed text-ink">
          <Icon name="info" size={20} className="mt-0.5 text-brand" />
          {g.memo}
        </p>
      )}
      {unknown && (
        <p className="text-t14 leading-relaxed text-sub">
          {g.programName ? '지원 내용이 따로 적히지 않은 금액이에요.' : '지금까지 받은 지원금을 합친 금액이에요.'} 지원금 이름, 재난 종류, 사용 기한은 관리자가 지급할 때 적어 두면 여기에 보여요.
        </p>
      )}
      {link && (
        <Link to={link.to} className="flex h-12 items-center justify-center gap-1.5 rounded-[14px] bg-sky-50 text-t16 font-bold text-brand">
          {link.label} <Icon name="chevronRight" size={18} />
        </Link>
      )}
    </Card>
  )
}
