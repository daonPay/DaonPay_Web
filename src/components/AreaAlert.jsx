import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { notificationApi } from '../api/endpoints'
import { homeArea } from '../lib/geo'
import Icon from './ui/Icon'
import { Button } from './ui/kit'

// 홈 맨 위: 사는 곳(회원가입 때 넣은 시·군·구)에 온 중요한 알림을 바로 보여 줘요
//   - 재난 위험 (위성이 우리 동네 재난을 찾으면 서버가 그 시·군·구 회원에게 보내요) → 사는 곳 대피소 보기, 119
//   - 지원금 들어옴 (재난 지역 지급·관리자 지급) → 내 지원금 보기
// 버튼을 누르거나 '확인했어요'를 누르면 읽음으로 바꿔서 다시 안 떠요.
export default function AreaAlert({ alerts, big = false }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { disaster, grant } = alerts
  if (!disaster && !grant) return null
  const home = homeArea()

  const done = async (n, to) => {
    try {
      await notificationApi.read(n.notificationId)
    } catch {
      /* 읽음 표시를 못 해도 이동은 해요 */
    }
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
    if (to) navigate(to)
  }

  return (
    <div className="flex flex-col gap-3">
      {disaster && (
        <section className="flex flex-col gap-3 rounded-[24px] bg-danger p-5 text-white shadow-[0_8px_24px_rgba(220,38,38,0.25)]" aria-live="polite">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20">
              <Icon name="alert" size={24} />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-t14 font-bold opacity-90">{home ? `사는 곳 · ${home.label}` : '내 지역'}</span>
              <h2 className={`${big ? 'text-t22' : 'text-t20'} leading-snug font-bold`}>{disaster.title}</h2>
              {disaster.content && <p className={`${big ? 'text-t17' : 'text-t15'} leading-relaxed opacity-95`}>{disaster.content}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="white" icon="shield" onClick={() => done(disaster, home ? '/shelters?near=home' : '/shelters')} className="!text-danger">
              가까운 대피소
            </Button>
            <Button to="tel:119" variant="white" icon="phone" className="!text-danger">
              119 전화
            </Button>
          </div>
          <button type="button" onClick={() => done(disaster)} className="self-end text-t14 font-bold underline underline-offset-4 opacity-90">
            확인했어요
          </button>
        </section>
      )}
      {grant && (
        <section className="flex items-center gap-3 rounded-[24px] bg-brand-soft p-4 ring-1 ring-sky-200">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white">
            <Icon name="gift" size={22} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={`${big ? 'text-t18' : 'text-t16'} font-bold text-ink-strong`}>{grant.title}</span>
            {grant.content && <span className="text-t14 text-sub">{grant.content}</span>}
          </div>
          <Button size="md" onClick={() => done(grant, '/my/fund')}>
            보기
          </Button>
        </section>
      )}
    </div>
  )
}
