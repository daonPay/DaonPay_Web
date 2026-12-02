import { Link } from 'react-router-dom'
import { adminApi, placeApi } from '../../api/endpoints'
import { useApi } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import Icon from '../../components/ui/Icon'
import { Card, IconBox } from '../../components/ui/kit'
import { AdminTitle } from './adminUi'

const count = (q) => placeApi.list({ ...q, page: 0, size: 1 }).then((r) => r?.totalElements ?? 0)

// 관리자 첫 화면: 숫자 몇 개 + 자주 하는 일 바로가기
export default function AdminHome() {
  const stats = useApi(qk.adminStats, () =>
    Promise.all([
      count({}),
      count({ status: 'OPEN' }),
      count({ status: 'SUSPENDED' }),
      count({ category: 'SHELTER' }),
      adminApi.proposals('PENDING').then((l) => l?.length ?? 0),
      adminApi.terminals().then((l) => l?.length ?? 0),
    ]),
  )
  const [all, open, suspended, shelters, pending, terminals] = stats.data ?? []
  const n = (v) => (stats.loading && !stats.data ? '…' : stats.error ? '-' : (v ?? 0).toLocaleString('ko-KR'))

  const CARDS = [
    { label: '등록된 장소', value: n(all), icon: 'store', to: '/admin/places' },
    { label: '운영 중', value: n(open), icon: 'check', tone: 'ok', to: '/admin/places?status=OPEN' },
    { label: '일시 중단', value: n(suspended), icon: 'clock', tone: 'warn', to: '/admin/places?status=SUSPENDED' },
    { label: '대피소', value: n(shelters), icon: 'shield', tone: 'point', to: '/admin/places?category=SHELTER' },
    { label: '검토 대기 제안', value: n(pending), icon: 'help', tone: 'warn', to: '/admin/proposals' },
    { label: '가게 단말기', value: n(terminals), icon: 'qr', to: '/admin/terminals' },
  ]

  return (
    <>
      <AdminTitle title="한눈에 보기" desc="재난지원금 사용처와 결제 단말기를 관리해요." />
      {stats.error && <p className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 text-danger">{stats.error.message}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {CARDS.map((c) => (
          <Link key={c.label} to={c.to} className="group">
            <Card className="flex items-center gap-4 p-5 transition-transform group-hover:-translate-y-0.5">
              <IconBox name={c.icon} tone={c.tone ?? 'brand'} />
              <div className="flex flex-col">
                <span className="text-t14 text-sub">{c.label}</span>
                <span className="text-t28 leading-tight font-bold text-ink-strong">{c.value}</span>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <Link to="/admin/auto" className="group">
        <Card className="flex flex-wrap items-center gap-4 p-5 transition-transform group-hover:-translate-y-0.5">
          <IconBox name="refresh" tone="ok" size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-t18 font-bold text-ink-strong">자동 운영</span>
            <span className="text-t14 text-sub">정부 공공데이터로 사용처·대피소·재난 대응·지원금을 자동으로 채워요.</span>
          </div>
          <Icon name="chevronRight" size={24} className="text-sky-400" />
        </Card>
      </Link>

      <Link to="/admin/setup" className="group">
        <Card className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-brand to-sky-400 p-5 text-white transition-transform group-hover:-translate-y-0.5">
          <span className="grid size-12 place-items-center rounded-[16px] bg-white/20">
            <Icon name="magic" size={26} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-t18 font-bold">시연 준비 한 번에</span>
            <span className="text-t14 text-white/85">근처 실제 가게 등록, 단말기 발급, 체험 회원 지원금 지급을 버튼 하나로 해요.</span>
          </div>
          <Icon name="chevronRight" size={24} />
        </Card>
      </Link>

      <h2 className="mt-2 text-t18 font-bold text-ink-strong">시연 순서</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {[
          ['shield', 'AI 사용처 제안', '재난 지역과 상황을 적으면 위험한 사용처를 잠시 닫자고 제안해요. 승인하면 바로 반영돼요.', '/admin/proposals'],
          ['gift', '지원금 지급', '회원번호와 금액을 넣어 지원금을 지급해요.', '/admin/funds'],
          ['qr', '가게 단말기 등록', '사용처에 단말기를 등록하면 코드와 비밀키가 나와요. 가게 화면에서 손님 QR을 확인해요.', '/admin/terminals'],
          ['store', '사용처 관리', '사용처를 새로 등록하고, 운영 상태와 파는 물건을 바꿔요.', '/admin/places'],
        ].map(([icon, title, desc, to], i) => (
          <Link key={title} to={to} className="group">
            <Card className="flex h-full items-start gap-4 p-5 transition-colors group-hover:bg-sky-50/50">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-t15 font-bold text-white">{i + 1}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2 text-t17 font-bold text-ink-strong">
                  <Icon name={icon} size={20} className="text-brand" />
                  {title}
                </span>
                <span className="text-t14 text-sub">{desc}</span>
              </div>
              <Icon name="chevronRight" size={20} className="mt-1 text-sky-400" />
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}
