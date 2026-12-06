import { useState } from 'react'
import { Link } from 'react-router-dom'
import { date } from '../api/labels'
import { useAuth } from '../auth/auth'
import { useSettings } from '../context/settings'
import { APPLY_METHODS, APPLY_STATUS, applyStateText, applyStep, useApplied } from '../lib/benefitApply'
import { expectedOf } from '../lib/benefitAmount'
import Icon from './ui/Icon'
import { Button, Card, InfoRows, Pill } from './ui/kit'

// 내가 넣은 지원금 신청 한 건: 지금 어디까지 왔는지 + 신청서 내용 + 수정하기
//   a: useApplied의 한 줄 { serviceId, name, status, method, appliedAt, docs, form }
//   got: 이 지원금을 실제로 받았으면 받은 기록 (findReceived 결과)
const STEPS = ['신청서 작성', '신청 내기', '심사 중', '지원금 받음']


export default function ApplicationCard({ a, got, profile, defaultOpen = false }) {
  const { user } = useAuth()
  const { notify } = useSettings()
  const markApplied = useApplied((s) => s.markApplied)
  const [open, setOpen] = useState(defaultOpen)
  const step = applyStep(a, got)
  const st = got ? { label: '받았어요', tone: 'brand' } : APPLY_STATUS[a.status]
  const e = expectedOf({ serviceName: a.name }, profile)
  const id = encodeURIComponent(a.serviceId)
  const f = a.form ?? {}

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill tone={st.tone}>{st.label}</Pill>
          {a.method && (
            <Pill tone="sky" className="gap-1">
              <Icon name={APPLY_METHODS[a.method]?.icon ?? 'file'} size={14} /> {APPLY_METHODS[a.method]?.label}
            </Pill>
          )}
        </div>
        <Link to={`/benefits/${id}`} className="text-t18 leading-snug font-bold text-ink-strong hover:text-brand">
          {a.name}
        </Link>
        <p className="text-t15 text-sub">{applyStateText(a, got)}</p>
      </div>

      {/* 지금 어디까지 왔는지 */}
      <ol className="grid grid-cols-4 gap-1" aria-label={`진행 상황: ${STEPS[step - 1]}까지`}>
        {STEPS.map((s, i) => {
          const done = i < step
          const now = i === step - 1
          return (
            <li key={s} className="flex flex-col items-center gap-1.5 text-center">
              <span className={`h-1.5 w-full rounded-full ${done ? 'bg-brand' : 'bg-sky-100'}`} />
              <span className={`text-t12 leading-tight ${now ? 'font-bold text-brand' : done ? 'text-ink' : 'text-mute'}`}>{s}</span>
            </li>
          )
        })}
      </ol>

      {open && (
        <div className="rounded-[16px] bg-surface px-4">
          <InfoRows
            rows={[
              ['예상 지원금', e && e.kind !== 'unknown' ? `${e.main} (예상)` : '주는 곳에서 정해요'],
              got && ['받은 금액', `${Number(got.amount ?? 0).toLocaleString('ko-KR')}원`],
              [a.status === 'APPLIED' ? '신청한 날' : '만든 날', date(a.appliedAt)],
              ['신청 방법', APPLY_METHODS[a.method]?.label],
              ['이름', f.name],
              ['연락처', f.phone || '적지 않음'],
              ['사는 곳', f.address],
              ['신청하는 이유', [...(f.reasons ?? []), f.memo].filter(Boolean).join(', ') || '적지 않음'],
              a.docs && ['챙긴 서류', `${a.docs.length}가지`],
            ].filter(Boolean)}
          />
        </div>
      )}

      <button type="button" onClick={() => setOpen(!open)} className="flex items-center justify-center gap-1 text-t15 font-bold text-brand" aria-expanded={open}>
        {open ? '신청서 내용 접기' : '신청서 내용 보기'}
        <Icon name="chevronDown" size={18} className={open ? 'rotate-180' : ''} />
      </button>

      <div className="grid grid-cols-2 gap-2">
        <Button to={`/benefits/${id}/apply?edit=1`} variant="sky" size="md" icon="edit">
          수정하기
        </Button>
        {a.status === 'READY' && !got ? (
          <Button size="md" icon="check" onClick={() => (markApplied(user?.userId, a.serviceId), notify('신청을 냈다고 기록했어요.'))}>
            신청을 마쳤어요
          </Button>
        ) : (
          <Button to={`/benefits/${id}/apply?view=1`} variant="gray" size="md" icon="file">
            신청서 보기
          </Button>
        )}
      </div>
    </Card>
  )
}
