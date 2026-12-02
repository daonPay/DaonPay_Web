import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { disasterApi, programApi } from '../../api/endpoints'
import { useApi, usePaged } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { disasterType, manwon, periodState } from '../../api/labels'
import Icon from '../../components/ui/Icon'
import { Chips, Empty, ErrorBox, List, MoreButton, Row, Screen, SearchBox, Skeleton, SHADOW, Status } from '../../components/ui/kit'

// 지원금 목록: 재난별로 고르고, 이름으로 찾기
export default function BenefitsPage() {
  const [params, setParams] = useSearchParams()
  const disasterId = params.get('disaster') ?? ''
  const [text, setText] = useState(params.get('q') ?? '')
  const [keyword, setKeyword] = useState(text)

  // 입력이 멈추고 0.4초 뒤에 검색
  useEffect(() => {
    const t = setTimeout(() => setKeyword(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])

  const disasters = useApi(qk.disasters({ status: 'ONGOING', size: 10 }), () => disasterApi.list({ status: 'ONGOING', page: 0, size: 10 }))
  const list = usePaged(qk.programs({ disasterId, keyword }), (page) =>
    programApi.list({ disasterId: disasterId || undefined, keyword: keyword || undefined, page, size: 20 }),
  )

  const chips = [['', '전체'], ...(disasters.data?.content ?? []).map((d) => [String(d.disasterId), d.disasterName, disasterType(d.disasterType).icon])]

  return (
    <Screen title="지원금">
      <div className="grid grid-cols-2 gap-2">
        <Shortcut to="/find" icon="search" title="내 지원금 찾기" desc="몇 가지만 고르면 돼요" dark />
        <Shortcut to="/applications" icon="file" title="내 신청" desc="진행 상황 보기" />
      </div>

      <SearchBox value={text} onChange={setText} placeholder="지원금 이름으로 찾기" />
      {chips.length > 1 && (
        <Chips
          items={chips}
          value={disasterId}
          onChange={(v) => {
            const next = new URLSearchParams(params)
            if (v) next.set('disaster', v)
            else next.delete('disaster')
            setParams(next, { replace: true })
          }}
        />
      )}

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} loginDesc="지원사업 목록은 로그인 후 볼 수 있어요." />
      ) : list.loading && list.items.length === 0 ? (
        <Skeleton rows={4} />
      ) : list.items.length === 0 ? (
        <Empty icon="gift" title="찾는 지원금이 없어요" desc={keyword ? '다른 말로 검색해 보세요.' : '지금은 열린 지원사업이 없어요.'} />
      ) : (
        <>
          <p className="-mb-2 px-1 text-t14 text-sub">{list.total}개</p>
          <List>
            {list.items.map((p) => {
              const st = periodState(p.applicationStart, p.applicationEnd)
              return (
                <Row
                  key={p.programId}
                  to={`/benefits/${p.programId}`}
                  icon="gift"
                  tone={st.open ? 'brand' : 'gray'}
                  title={p.programName}
                  desc={p.organization}
                  right={
                    <>
                      <span className="text-t16 font-bold text-ink-strong">{manwon(p.supportAmount)}</span>
                      <Status tone={st.tone}>{st.label}</Status>
                    </>
                  }
                />
              )
            })}
          </List>
          <MoreButton list={list} />
        </>
      )}
    </Screen>
  )
}

function Shortcut({ to, icon, title, desc, dark }) {
  return (
    <Link
      to={to}
      className={`flex flex-col gap-3 rounded-[22px] p-4 transition-transform active:scale-[0.98] ${dark ? 'bg-brand text-white' : `bg-white text-ink ${SHADOW}`}`}
    >
      <span className={`grid size-11 place-items-center rounded-[14px] ${dark ? 'bg-white/15' : 'bg-brand-soft text-brand'}`}>
        <Icon name={icon} size={24} />
      </span>
      <span className="flex flex-col">
        <span className="text-t17 font-bold">{title}</span>
        <span className={`text-t14 ${dark ? 'text-white/70' : 'text-sub'}`}>{desc}</span>
      </span>
    </Link>
  )
}
