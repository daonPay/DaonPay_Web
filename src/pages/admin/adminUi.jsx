import { Card } from '../../components/ui/kit'

// 관리자 화면 공통: 제목줄
export function AdminTitle({ title, desc, right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-t28 font-bold tracking-tight text-ink-strong">{title}</h1>
        {desc && <p className="text-t15 text-sub">{desc}</p>}
      </div>
      {right}
    </div>
  )
}

// 관리자 화면 공통: 표
export function Table({ head, children, empty }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead className="bg-sky-50/70 text-t13 font-bold text-sub">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-4 py-3 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-sky-100 text-t15 text-ink">{children}</tbody>
        </table>
      </div>
      {empty}
    </Card>
  )
}
