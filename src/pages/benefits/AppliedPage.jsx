import { Link } from 'react-router-dom'
import { date } from '../../api/labels'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech, useSettings } from '../../context/settings'
import { APPLY_METHODS, APPLY_STATUS, myApplied, useApplied } from '../../lib/benefitApply'
import { findReceived } from '../../lib/benefitMatch'
import { useMyGrants } from '../../lib/myGrants'
import Icon from '../../components/ui/Icon'
import { Button, Card, Empty, NeedLogin, Pill, Screen } from '../../components/ui/kit'

// 내 신청 내역 (/benefits/applied)
// 신청서를 만든 지원금과 신청한 지원금을 모아 보여 줘요. (이 기기에 저장한 기록)
// 신청한 지원금이 실제로 들어오면 '받았어요'로 바뀌어요.
export default function AppliedPage() {
  const { isLoggedIn, user } = useAuth()
  const { notify } = useSettings()
  const items = myApplied(
    useApplied((s) => s.items),
    user?.userId,
  )
  const markApplied = useApplied((s) => s.markApplied)
  const remove = useApplied((s) => s.remove)
  const mine = useMyGrants()
  const grants = mine.data?.grants ?? []
  const receivedOf = (a) => findReceived(grants, { serviceId: a.serviceId, serviceName: a.name })

  const ready = items.filter((a) => a.status === 'READY').length
  useScreenSpeech(
    sentences(
      '내 신청 내역 화면이에요.',
      items.length ? `신청한 지원금은 ${items.length - ready}개, 아직 내지 않은 신청서는 ${ready}개예요.` : '아직 신청한 지원금이 없어요.',
      '지원금 찾아보기 버튼을 누르면 더 받을 수 있는 지원금을 찾아 드려요.',
    ),
  )

  if (!isLoggedIn)
    return (
      <Screen back title="내 신청 내역">
        <NeedLogin title="로그인하면 신청 내역을 볼 수 있어요" reason="신청 내역을 보려면 로그인이 필요해요." />
      </Screen>
    )

  return (
    <Screen back title="내 신청 내역">
      {items.length === 0 ? (
        <Empty
          icon="file"
          title="아직 신청한 지원금이 없어요"
          desc="받을 수 있는 지원금을 찾아 바로 신청해 보세요."
          action={
            <Button to="/benefits/find" icon="search" className="mt-1">
              지원금 찾아보기
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((a) => {
            const got = receivedOf(a)
            const st = got ? { label: '받았어요', tone: 'brand', desc: '지원금이 들어왔어요' } : APPLY_STATUS[a.status]
            return (
              <Card key={a.serviceId} className="flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={st.tone}>{st.label}</Pill>
                  {a.method && (
                    <Pill tone="sky" className="gap-1">
                      <Icon name={APPLY_METHODS[a.method]?.icon ?? 'file'} size={14} /> {APPLY_METHODS[a.method]?.label}
                    </Pill>
                  )}
                </div>
                <Link to={`/benefits/${encodeURIComponent(a.serviceId)}`} className="text-t18 leading-snug font-bold text-ink-strong hover:text-brand">
                  {a.name}
                </Link>
                <p className="text-t15 text-sub">
                  {date(a.appliedAt)} · {st.desc}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button to={`/benefits/${encodeURIComponent(a.serviceId)}/apply?view=1`} variant="sky" size="md" icon="file">
                    신청서 보기
                  </Button>
                  {a.status === 'READY' ? (
                    <Button size="md" icon="check" onClick={() => (markApplied(user?.userId, a.serviceId), notify('신청했다고 기록했어요.'))}>
                      신청을 마쳤어요
                    </Button>
                  ) : (
                    <Button
                      variant="gray"
                      size="md"
                      onClick={() => (remove(user?.userId, a.serviceId), notify('신청 기록을 지웠어요.'))}
                    >
                      기록 지우기
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Button to="/benefits/find" variant="sky" icon="search" className="w-full">
        더 받을 수 있는 지원금 찾아보기
      </Button>
      <p className="flex gap-2 px-1 text-t13 leading-relaxed text-mute">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        신청 기록은 이 휴대폰에만 저장돼요. 받을지 말지는 지원금을 주는 곳에서 정하고, 지원금이 들어오면 알림으로 알려 드려요.
      </p>
    </Screen>
  )
}
