import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { applicationApi } from '../../api/endpoints'
import { useApi, usePaged } from '../../api/hooks'
import { qk } from '../../api/queryKeys'
import { DOCUMENT_STATUS, applicationStatus, canCancel, date } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import {
  Async,
  Button,
  Card,
  Chips,
  Empty,
  ErrorBox,
  IconBox,
  InfoRows,
  List,
  MoreButton,
  NeedLogin,
  Row,
  Screen,
  Section,
  Sheet,
  Skeleton,
  Status,
} from '../../components/ui/kit'

const FILTERS = [
  ['', '전체'],
  ['PENDING', '접수됨'],
  ['REVIEWING', '심사 중'],
  ['APPROVED', '승인'],
  ['REJECTED', '반려'],
]

export function ApplicationsPage() {
  const { isLoggedIn } = useAuth()
  const [status, setStatus] = useState('')
  const list = usePaged(qk.applications(status), (page) => applicationApi.mine({ status: status || undefined, page, size: 20 }), { enabled: isLoggedIn })

  return (
    <Screen back title="내 신청">
      {!isLoggedIn ? (
        <NeedLogin desc="신청한 지원금의 진행 상황을 볼 수 있어요." />
      ) : (
        <>
          <Chips items={FILTERS} value={status} onChange={setStatus} />
          {list.error ? (
            <ErrorBox error={list.error} onRetry={list.reload} />
          ) : list.loading && list.items.length === 0 ? (
            <Skeleton rows={3} />
          ) : list.items.length === 0 ? (
            <Empty icon="file" title="신청한 지원금이 없어요" action={<Button to="/find" size="md" icon="search">내 지원금 찾기</Button>} />
          ) : (
            <>
              <List>
                {list.items.map((a) => {
                  const s = applicationStatus(a.applicationStatus)
                  return (
                    <Row
                      key={a.applicationId}
                      to={`/applications/${a.applicationId}`}
                      icon={s.icon}
                      tone={s.tone}
                      title={a.programName ?? `신청 #${a.applicationId}`}
                      desc={`${date(a.appliedAt)} 신청`}
                      right={<Status tone={s.tone}>{s.label}</Status>}
                    />
                  )
                })}
              </List>
              <MoreButton list={list} />
            </>
          )}
        </>
      )}
    </Screen>
  )
}

const FLOW = ['PENDING', 'REVIEWING', 'APPROVED']

export function ApplicationDetailPage() {
  const { id } = useParams()
  const { notify } = useSettings()
  const app = useApi(qk.application(id), () => applicationApi.get(id))
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const cancel = async () => {
    setBusy(true)
    setError(null)
    try {
      await applicationApi.cancel(id)
      setAsk(false)
      notify('신청을 취소했어요.')
      app.reload()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen back title="신청 상세">
      <Async state={app} rows={4}>
        {(a) => {
          const s = applicationStatus(a.applicationStatus)
          const idx = FLOW.indexOf(a.applicationStatus)
          const stopped = a.applicationStatus === 'REJECTED' || a.applicationStatus === 'CANCELED'
          return (
            <>
              <Card className="flex flex-col gap-5 p-5">
                <div className="flex items-center gap-3">
                  <IconBox name={s.icon} tone={s.tone} size="lg" />
                  <div className="flex min-w-0 flex-col">
                    <Status tone={s.tone}>{s.label}</Status>
                    <h2 className="text-t20 leading-snug font-bold text-ink-strong">{a.programName ?? `신청 #${a.applicationId}`}</h2>
                  </div>
                </div>

                {/* 진행 단계 */}
                {!stopped && (
                  <ol className="grid grid-cols-3 gap-2">
                    {['접수', '심사', '지급 승인'].map((label, i) => {
                      const done = i <= idx
                      return (
                        <li key={label} className="flex flex-col items-center gap-2">
                          <span className={`grid size-10 place-items-center rounded-full ${done ? 'bg-brand text-white' : 'bg-surface text-mute'}`}>
                            {i < idx || (i === idx && i === 2) ? <Icon name="check" size={22} /> : <span className="text-t16 font-bold">{i + 1}</span>}
                          </span>
                          <span className={`text-t14 ${done ? 'font-bold text-ink' : 'text-sub'}`}>{label}</span>
                        </li>
                      )
                    })}
                  </ol>
                )}

                {a.applicationStatus === 'REJECTED' && a.rejectionReason && (
                  <p className="rounded-[16px] bg-danger-soft px-4 py-3 text-t15 text-danger">
                    <b>반려 사유</b> · {a.rejectionReason}
                  </p>
                )}

                <InfoRows
                  rows={[
                    ['신청 번호', a.applicationId],
                    ['신청한 날', date(a.appliedAt, { time: true })],
                    ['심사한 날', a.reviewedAt ? date(a.reviewedAt, { time: true }) : ''],
                  ]}
                />
              </Card>

              {a.applicationStatus === 'APPROVED' && (
                <Button to="/qr" icon="wallet" className="w-full">
                  지원금 쓰러 가기
                </Button>
              )}

              {a.documents?.length > 0 && (
                <Section title="제출 서류">
                  <List>
                    {a.documents.map((d) => {
                      const ds = DOCUMENT_STATUS[d.documentStatus] ?? { label: d.documentStatus, tone: 'gray' }
                      return <Row key={d.documentId} icon="file" tone="gray" title={d.documentName} right={<Status tone={ds.tone}>{ds.label}</Status>} />
                    })}
                  </List>
                </Section>
              )}

              {a.programId && (
                <Button to={`/benefits/${a.programId}`} variant="white" className="w-full shadow-sm">
                  지원금 안내 다시 보기
                </Button>
              )}

              {canCancel(a.applicationStatus) && (
                <button type="button" onClick={() => setAsk(true)} className="mx-auto py-2 text-t15 font-bold text-sub underline underline-offset-4">
                  신청 취소하기
                </button>
              )}

              {ask && (
                <Sheet title="신청을 취소할까요?" onClose={() => !busy && setAsk(false)}>
                  <p className="mb-4 text-t16 text-sub">취소하면 다시 신청해야 해요.</p>
                  {error && (
                    <p role="alert" className="mb-4 rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
                      {error.status === 409 ? '지금 단계에서는 취소할 수 없어요.' : error.message}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="gray" onClick={() => setAsk(false)} disabled={busy}>
                      그대로 두기
                    </Button>
                    <Button variant="danger" onClick={cancel} loading={busy}>
                      취소하기
                    </Button>
                  </div>
                </Sheet>
              )}
            </>
          )
        }}
      </Async>
    </Screen>
  )
}
