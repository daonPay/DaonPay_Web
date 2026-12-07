import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { placeApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { PLACE_STATUS, areaLabel, placeCategory } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { josa, listOut, sentences, useScreenSpeech } from '../../context/settings'
import PlaceMap from '../../components/PlaceMap'
import Icon from '../../components/ui/Icon'
import { formatDistance, useAreaCenter, useMyLocation, walkMinutes } from '../../lib/geo'
import AreaPicker from '../../components/AreaPicker'
import { mergePlaces, useNearbyPlaces, useOsmNearby } from '../../lib/nearby'
import { realSource } from '../../lib/osm'
import {
  Async,
  BottomAction,
  Button,
  Card,
  Choice,
  Empty,
  ErrorBox,
  IconBox,
  InfoRows,
  List,
  Row,
  Screen,
  SearchBox,
  Section,
  Skeleton,
  Spinner,
  Status,
} from '../../components/ui/kit'

// 사용처 탭의 종류 (대피소는 따로 탭이 있어요)
const TYPES = [
  ['MERCHANT', '가게', 'store'],
  ['PHARMACY', '약국', 'pill'],
  ['ETC', '기타', 'bag'],
]

// 사용처: 지원금을 쓸 수 있는 가게·약국 / 대피소: 가까운 대피소 (같은 화면을 모드만 바꿔 써요)
// 위에는 실제 지도(내 위치 + 장소 핀), 아래에는 가까운 순 목록
export function PlacesPage({ mode = 'use' }) {
  const shelter = mode === 'shelter'
  const navigate = useNavigate()
  const { openLogin } = useAuth()
  const [params, setParams] = useSearchParams()
  const type = shelter ? 'SHELTER' : (params.get('type') ?? '')
  // 다른 지역 보기: ?region=경상북도&district=의성군 (비어 있으면 내 주변)
  const region = params.get('region') ?? ''
  const district = params.get('district') ?? ''
  const [text, setText] = useState('')
  const [keyword, setKeyword] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  // ?near=home: 사는 곳(시·군·구) 기준으로 열기 (홈의 '우리 동네 재난' 알림에서 들어올 때)
  const loc = useMyLocation({ preferHome: params.get('near') === 'home' })
  const area = useAreaCenter(region, district) // 고른 지역의 가운데
  const center = area ? area.pos : loc.pos

  useEffect(() => {
    const t = setTimeout(() => setKeyword(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])

  const setParam = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const near = useNearbyPlaces({
    center,
    category: type || undefined,
    exclude: shelter || type ? undefined : 'SHELTER', // 사용처 탭 '전체'에서는 대피소 빼기
    keyword,
    region,
  })
  // 지도에 공개된 주변 실제 장소 (등록 안 된 곳) — 지역을 고르면 '내 주변'이 아니라서 빼요
  // 지도의 실제 장소(등록 안 된 곳): 내 주변이면 내 위치, 다른 지역을 고르면 그 지역 가운데에서 찾아요
  const osm = useOsmNearby({
    center,
    category: type || undefined,
    exclude: shelter || type ? undefined : 'SHELTER',
    keyword,
    radius: region && !district ? 15000 : shelter || district ? 5000 : 2000,
  })
  const [onlyPay, setOnlyPay] = useState(false)
  const merged = mergePlaces(near.items, osm.items)
  const items = onlyPay
    ? merged.filter((p) => !p.unregistered)
    : shelter
      ? [...merged.filter((p) => !p.backup), ...merged.filter((p) => p.backup)] // 공식 대피소 먼저, 그다음 학교·행정복지센터
      : merged
  const backupOnly = shelter && items.length > 0 && items.every((p) => p.backup)
  const needLogin = near.error?.needsLogin
  const listLoading = near.loading && (osm.loading || !osm.items.length)
  const selected = items.find((p) => p.id === selectedId) ?? null

  // 목록은 한 쪽에 PAGE_SIZE곳씩 보여 줘요. 종류·지역·검색어가 바뀌면 첫 쪽으로 돌아가요.
  const listKey = [type, region, district, keyword, onlyPay].join('|')
  const [pager, setPager] = useState({ key: listKey, page: 0 })
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const page = Math.min(pager.key === listKey ? pager.page : 0, pageCount - 1)
  const pageItems = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const goPage = (n) => setPager({ key: listKey, page: Math.max(0, Math.min(n, pageCount - 1)) })

  const pick = (p) => {
    setSelectedId(p.id)
    // 지도에서 고른 곳이 다른 쪽에 있으면 그 쪽으로 넘겨요
    const i = items.findIndex((x) => x.id === p.id)
    if (i >= 0) goPage(Math.floor(i / PAGE_SIZE))
    setTimeout(() => document.getElementById(`place-${p.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 0)
  }

  // 화면 읽어 주기: 가까운 곳부터
  const what = shelter ? '대피소' : type ? placeCategory(type).label : '지원금을 쓸 수 있는 곳'
  const base = area ? (area.pos?.label ?? areaLabel({ region, district })) : loc.status === 'ok' ? '내 위치' : `${loc.pos?.label ?? '기본 위치'}`
  const nearest = items.filter((p) => p.distance != null).slice(0, 3)
  useScreenSpeech(
    listLoading || near.locating > 0 || osm.loading
      ? null
      : sentences(
          shelter ? '대피소 화면이에요. 위급하면 바로 119에 전화하세요. 화면 위에 119 전화 버튼이 있어요.' : '가게 화면이에요. 지원금을 쓸 수 있는 가게와 약국을 보여 줘요.',
          '위쪽 지도에 장소가 표시돼 있어요.',
          near.error && !items.length
            ? near.error.message
            : nearest.length
              ? `${base}에서 가장 가까운 ${josa(what, '은/는')} ${nearest.map((p) => `${p.name}, ${formatDistance(p.distance)}${p.unregistered && !shelter ? ', 지원금 사용은 확인이 필요해요' : ''}`).join('. ')}예요.`
              : items.length
                ? `${what} ${items.length}곳이 있어요.`
                : `근처에 ${josa(what, '이/가')} 없어요.`,
          '목록에서 장소를 누르면 지도에서 위치를 보여 드려요.',
        ),
  )

  return (
    <Screen title={shelter ? '대피소' : '가게'}>
      <p className="-mt-3 px-1 text-t15 text-sub">
        {shelter ? '재난이 났을 때 몸을 피할 수 있는 곳이에요.' : '지원금으로 결제할 수 있는 곳이에요.'} 가까운 곳부터 보여 드려요.
      </p>
      {shelter && (
        <a href="tel:119" className="flex items-center gap-3 rounded-[20px] bg-point-soft px-4 py-3.5 text-point">
          <Icon name="phone" size={22} />
          <span className="flex-1 text-t16 font-bold">위급하면 바로 119에 전화하세요</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-t15 font-bold">119</span>
        </a>
      )}
      {!shelter && (
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map(([k, label, icon]) => {
            const on = type === k
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setParam('type', on ? '' : k)}
                className={`flex items-center justify-center gap-2 rounded-[16px] py-3 text-t15 font-bold transition-colors ${
                  on ? 'bg-brand text-white' : 'bg-white text-ink shadow-[0_1px_2px_rgba(31,99,224,0.04),0_6px_20px_rgba(31,99,224,0.07)]'
                }`}
              >
                <Icon name={icon} size={20} className={on ? '' : 'text-brand'} />
                {label}
              </button>
            )
          })}
        </div>
      )}

      {/* 지도 */}
      <div className="flex flex-col gap-2">
        {/* 내 위치 ↔ 사는 곳(회원가입 때 넣은 시·군·구): 사는 동네에 재난이 났을 때 그곳 대피소·가게를 바로 봐요 */}
        {loc.home && !region && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="지도 기준">
            <Choice on={loc.status === 'ok'} onClick={loc.locate} className="!py-2.5 !text-t15">
              <Icon name="pin" size={18} />
              내 위치
            </Choice>
            <Choice on={loc.status === 'home'} onClick={loc.goHome} className="!py-2.5 !text-t15">
              <Icon name="home" size={18} />
              사는 곳 ({loc.home.district})
            </Choice>
          </div>
        )}
        {center && <PlaceMap center={center} mine={!area && loc.status === 'ok'} places={items} selectedId={selectedId} onSelect={pick} height={320} />}
        {!center && (
          <div className="grid h-[320px] place-items-center rounded-[24px] bg-sky-50 text-t15 text-sub">
            {area?.failed ? `${areaLabel({ region, district })}의 위치를 찾지 못했어요. 아래 목록에서 볼 수 있어요.` : area ? `${areaLabel({ region, district })}을(를) 찾는 중이에요…` : '내 위치를 찾는 중이에요…'}
          </div>
        )}
        {!area && loc.status === 'fallback' && (
          <div className="flex items-center gap-2 rounded-[14px] bg-sky-50 px-4 py-2.5 text-t14 text-sub">
            <Icon name="info" size={18} className="shrink-0 text-brand" />
            <span className="flex-1">
              {loc.message} {loc.pos?.label} 기준으로 보여 드려요.
            </span>
            <button type="button" onClick={loc.locate} className="shrink-0 font-bold text-brand">
              다시 찾기
            </button>
          </div>
        )}
      </div>

      {/* 고른 곳 */}
      {selected && (
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-start gap-3">
            <IconBox name={placeCategory(selected.category).icon} tone={selected.category === 'SHELTER' ? 'point' : 'brand'} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-t18 font-bold text-ink-strong">{selected.name}</span>
              <span className="text-t14 text-sub">
                {placeCategory(selected.category).label}
                {selected.distance != null && ` · ${formatDistance(selected.distance)} · 걸어서 약 ${walkMinutes(selected.distance)}분`}
              </span>
              <span className="truncate text-t14 text-sub">{selected.address}</span>
            </div>
          </div>
          {selected.unregistered && (
            <p className="flex gap-2 rounded-[14px] bg-sky-50 px-4 py-3 text-t14 text-sub">
              <Icon name="info" size={18} className="mt-0.5 shrink-0 text-brand" />
              {selected.category === 'SHELTER'
                ? '지도에 공개된 대피 장소예요. 다온페이에 등록된 대피소는 아니에요.'
                : '지도에 있는 실제 가게예요. 다온페이 가게로 등록되지 않아 지원금 결제가 안 될 수 있어요.'}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {selected.id && !selected.unregistered ? (
              <Button variant="sky" size="md" onClick={() => navigate(`/places/${selected.id}`)}>
                자세히 보기
              </Button>
            ) : (
              <span />
            )}
            {selected.lat != null && (
              <Button
                size="md"
                icon="arrowRight"
                onClick={() => window.open(`https://map.kakao.com/link/to/${encodeURIComponent(selected.name)},${selected.lat},${selected.lng}`, '_blank', 'noopener')}
              >
                길찾기
              </Button>
            )}
          </div>
        </Card>
      )}

      <SearchBox value={text} onChange={setText} placeholder={shelter ? '대피소 이름으로 찾기' : '이름으로 찾기 (예: 마트, 약국)'} />
      <AreaPicker
        value={{ region, district }}
        nearLabel={shelter ? '내 주변 대피소' : '내 주변'}
        onChange={(v) => {
          const next = new URLSearchParams(params)
          for (const k of ['region', 'district', 'near']) next.delete(k)
          if (v.region) next.set('region', v.region)
          if (v.district) next.set('district', v.district)
          setSelectedId(null)
          setParams(next, { replace: true })
        }}
      />

      {needLogin && items.length > 0 && (
        <Card className="flex items-center gap-3 p-4">
          <IconBox name="user" size="sm" />
          <p className="flex-1 text-t14 text-sub">지금은 지도에 공개된 주변 장소만 보여요. 로그인하면 지원금을 쓸 수 있는 등록 장소도 함께 보여요.</p>
          <Button size="md" onClick={() => openLogin()}>
            로그인
          </Button>
        </Card>
      )}
      {!shelter && merged.some((p) => p.unregistered) && (
        <button
          type="button"
          role="switch"
          aria-checked={onlyPay}
          onClick={() => setOnlyPay((v) => !v)}
          className="flex items-center justify-between gap-3 rounded-[16px] bg-white px-4 py-3 text-left ring-1 ring-sky-100"
        >
          <span className="text-t15 font-bold text-ink">지원금 되는 곳만 보기</span>
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${onlyPay ? 'bg-brand' : 'bg-sky-100'}`}>
            <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${onlyPay ? 'left-6' : 'left-1'}`} />
          </span>
        </button>
      )}

      {near.error && !items.length && !osm.loading ? (
        <ErrorBox error={near.error} onRetry={loc.locate} loginDesc={shelter ? '대피소 목록은 로그인 후 볼 수 있어요.' : '가게 목록은 로그인 후 볼 수 있어요.'} />
      ) : listLoading ? (
        <Skeleton rows={4} />
      ) : items.length === 0 ? (
        <Empty
          icon={shelter ? 'shield' : 'store'}
          title="찾는 곳이 없어요"
          desc={
            osm.error
              ? `주변 장소 검색에 실패했어요. ${osm.error.message}`
              : realSource() === 'osm'
                ? '등록된 곳이 없고, 오픈스트리트맵에도 이 근처 장소 정보가 없어요. 카카오맵 키를 넣으면 주변 실제 장소가 보여요.'
                : '다른 지역이나 이름으로 찾아보세요.'
          }
        />
      ) : (
        <>
          {shelter && items.some((p) => p.backup) && (
            <p className="flex gap-2 rounded-[14px] bg-sky-50 px-4 py-3 text-t14 leading-relaxed text-ink">
              <Icon name="info" size={18} className="mt-0.5 shrink-0 text-brand" />
              <span>
                {backupOnly ? '이 근처에 등록된 공식 대피소 정보가 없어서, ' : ''}재난 때 대피 장소로 쓰이는 학교 운동장·체육관과 행정복지센터도 함께 보여 드려요. 정확한 지정 대피소는{' '}
                <a href="https://www.safekorea.go.kr" target="_blank" rel="noreferrer" className="font-bold text-brand underline underline-offset-2">
                  국민재난안전포털
                </a>
                에서 확인할 수 있어요.
              </span>
            </p>
          )}
          <div className="-mb-2 flex items-center justify-between px-1 text-t14 text-sub">
            <span>가까운 순 · {items.length}곳</span>
            {(near.locating > 0 || osm.loading) && (
              <span className="flex items-center gap-1.5 text-brand">
                <Spinner className="size-3.5" /> {near.locating > 0 ? `위치 찾는 중 ${near.locating}곳` : '주변 장소 찾는 중'}
              </span>
            )}
          </div>
          <List>
            {pageItems.map((p) => {
              const c = placeCategory(p.category)
              const on = p.id === selectedId
              return (
                <button
                  key={p.id ?? p.name}
                  id={`place-${p.id}`}
                  type="button"
                  onClick={() => (p.lat != null ? pick(p) : p.id && navigate(`/places/${p.id}`))}
                  aria-pressed={on}
                  className={`flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${on ? 'bg-sky-50' : 'hover:bg-tile'}`}
                >
                  <IconBox name={c.icon} tone={c.tone === 'point' ? 'point' : c.tone === 'ok' ? 'ok' : 'brand'} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-t17 font-bold text-ink">{p.name}</span>
                    <span className="truncate text-t14 text-sub">{[p.kind ?? c.label, p.address].filter(Boolean).join(' · ')}</span>
                    {p.unregistered ? (
                      <span className="w-fit rounded-full bg-surface px-2 py-0.5 text-t12 font-bold text-sub">{shelter ? (p.backup ? '대피할 수 있는 곳' : '지도 정보') : '지원금 확인 필요'}</span>
                    ) : (
                      !shelter && <span className="w-fit rounded-full bg-sky-50 px-2 py-0.5 text-t12 font-bold text-brand">지원금 사용 가능</span>
                    )}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    {p.distance != null ? (
                      <span className="text-t16 font-bold text-brand">{formatDistance(p.distance)}</span>
                    ) : (
                      <span className="text-t13 text-mute">{near.locating > 0 ? '찾는 중' : '위치 모름'}</span>
                    )}
                    {p.approx && <span className="text-t12 text-mute">대략</span>}
                    {p.available === false && <Status tone="gray">사용 불가</Status>}
                  </span>
                </button>
              )
            })}
          </List>
          {pageCount > 1 && <Pager page={page} count={pageCount} onChange={goPage} />}
          {near.source === 'address' && near.locating === 0 && (
            <p className="flex gap-2 px-1 text-t13 text-mute">
              <Icon name="info" size={16} className="mt-0.5 shrink-0" />
              등록된 주소로 위치를 찾아 보여 드려요{near.missing ? ` (위치를 못 찾은 곳 ${near.missing}곳)` : ''}. ‘대략’은 동네 중심으로 표시한 곳이에요.
            </p>
          )}
        </>
      )}
    </Screen>
  )
}

const PAGE_SIZE = 5

// 쪽 넘기기: 큰 '이전 / 다음' 버튼과 지금 몇 쪽인지 (어르신도 누르기 쉽게)
function Pager({ page, count, onChange }) {
  const btn = 'flex h-12 flex-1 items-center justify-center gap-1 rounded-[14px] bg-white text-t16 font-bold text-brand ring-1 ring-sky-100 transition-colors hover:bg-sky-50 disabled:text-mute disabled:hover:bg-white'
  return (
    <nav aria-label="목록 쪽 넘기기" className="flex items-center gap-2">
      <button type="button" className={btn} disabled={page === 0} onClick={() => onChange(page - 1)}>
        <Icon name="chevronLeft" size={18} /> 이전
      </button>
      <span className="min-w-[72px] text-center text-t16 font-bold text-ink" aria-live="polite">
        {page + 1} / {count}쪽
      </span>
      <button type="button" className={btn} disabled={page >= count - 1} onClick={() => onChange(page + 1)}>
        다음 <Icon name="chevronRight" size={18} />
      </button>
    </nav>
  )
}

export function PlaceRow({ p }) {
  const c = placeCategory(p.category)
  return (
    <Row
      to={`/places/${p.placeId}`}
      icon={c.icon}
      tone={c.tone === 'point' ? 'point' : c.tone === 'ok' ? 'ok' : 'brand'}
      title={p.placeName}
      desc={[c.label, [p.sigungu, p.address].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
      right={p.isActive === false ? <Status tone="gray">사용 불가</Status> : undefined}
    />
  )
}

export function PlaceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { requireAuth } = useAuth()
  const place = useApi(qk.place(id), () => placeApi.get(id))
  const pd = place.data
  useScreenSpeech(
    pd &&
      sentences(
        `${pd.placeName}, ${josa(placeCategory(pd.category).label, '이에요/예요')}.`,
        `주소는 ${josa([pd.sido, pd.sigungu, pd.address].filter(Boolean).join(' '), '이에요/예요')}.`,
        pd.isActive === false ? '지금은 쓸 수 없어요.' : `지금 ${josa(PLACE_STATUS[pd.status]?.label ?? '운영 중', '이에요/예요')}.`,
        pd.products?.length > 0 && `살 수 있는 물건은 ${listOut(pd.products.map((x) => x.productName), '가지')}예요.`,
        pd.category !== 'SHELTER' && '화면 아래에 QR로 결제하기 버튼이 있어요.',
      ),
  )

  return (
    <Screen back title="장소 정보">
      <Async state={place} rows={3}>
        {(p) => {
          const c = placeCategory(p.category)
          const st = PLACE_STATUS[p.status] ?? { label: p.status, tone: 'gray' }
          const shelter = p.category === 'SHELTER'
          const full = [p.sido, p.sigungu, p.address].filter(Boolean).join(' ')
          return (
            <>
              <Card className="flex flex-col items-center gap-3 px-5 py-7 text-center">
                <IconBox name={c.icon} tone={shelter ? 'point' : 'brand'} size="lg" />
                <span className="text-t15 font-bold text-sub">{c.label}</span>
                <h2 className="text-t24 font-bold text-ink-strong">{p.placeName}</h2>
                <Status tone={p.isActive === false ? 'gray' : st.tone}>{p.isActive === false && p.status === 'OPEN' ? '지금은 쓸 수 없어요' : st.label}</Status>
              </Card>

              <Card className="px-5 py-1">
                <InfoRows
                  rows={[
                    ['지역', [p.sido, p.sigungu].filter(Boolean).join(' ')],
                    ['주소', p.address],
                  ]}
                />
              </Card>

              {p.products?.length > 0 && (
                <Section title="살 수 있는 물건">
                  <div className="flex flex-wrap gap-2">
                    {p.products.map((x) => (
                      <span key={x.productId} className="rounded-full bg-white px-4 py-2 text-t15 font-medium text-ink shadow-sm ring-1 ring-sky-100">
                        {x.productName}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              {full && (
                <a
                  href={`https://map.kakao.com/?q=${encodeURIComponent(full)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-14 items-center justify-center gap-2 rounded-[16px] bg-white text-t17 font-bold text-brand shadow-sm hover:bg-sky-50"
                >
                  <Icon name="pin" size={22} /> 지도에서 위치 보기
                </a>
              )}

              {!shelter && (
                <BottomAction>
                  <Button
                    className="w-full"
                    icon="qr"
                    disabled={p.isActive === false}
                    onClick={() => requireAuth(() => navigate('/qr'), '결제하려면 로그인이 필요해요.')}
                  >
                    여기서 QR로 결제하기
                  </Button>
                </BottomAction>
              )}
            </>
          )
        }}
      </Async>
    </Screen>
  )
}
