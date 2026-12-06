// 말로 찾기 답변 만들기
// 서버(/voice/commands)는 대피소·사용처·QR·내역 4가지만 알아들어요. 그래서 자주 묻는 말은 화면에서 먼저 알아듣고,
// 내 지원금·신청 내역 같은 정보는 바로 말로 알려 줘요. 못 알아들은 말도 "모르겠어요"로 끝내지 않고
// 지원금 찾기로 넘기거나, 할 수 있는 일을 알려 줘요.
//
// answerLocal(text, ctx) → { speech, to?, go?, auto?, act? } | null
//   speech : 화면에 보이고 읽어 줄 답
//   to/go  : 갈 화면과 버튼 이름 (auto면 답을 다 읽은 뒤 저절로 넘어가요)
//   act    : 화면 설정 바꾸기 (fontUp, fontDown, senior, standard, voiceOn, voiceOff, readScreen)
// ctx: { name, loggedIn, fund: {balance,totalGranted}|null, suggest: useBenefitSuggestions(), applied: [], mode }
import { won } from '../api/labels'
import { TOPICS } from './benefitSearch'
import { expectedOf } from './benefitAmount'

const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s?!.,~'"“”‘’]/g, '')
const has = (t, ...words) => words.some((w) => t.includes(w))

// 재난별 행동 요령 (행정안전부 국민재난안전포털 기본 안내)
const SAFETY = [
  [['산불', '불이났', '화재', '불나'], '산불이나 불이 나면 바람이 부는 반대쪽, 불이 지나간 곳이나 큰길로 피하세요. 연기를 마시지 않게 젖은 수건으로 입과 코를 막고, 위급하면 119에 전화하세요.'],
  [['지진', '흔들'], '흔들리는 동안에는 탁자 아래로 들어가 머리를 보호하세요. 흔들림이 멈추면 계단으로 나가 건물에서 떨어진 넓은 곳으로 피하세요. 엘리베이터는 타지 마세요.'],
  [['홍수', '호우', '침수', '물이', '물에잠', '폭우'], '비가 많이 오면 높은 곳으로 피하고, 지하나 물가, 하천 다리 밑에는 가지 마세요. 물에 잠긴 길은 걷거나 차로 지나가지 마세요.'],
  [['태풍', '강풍', '바람'], '태풍이 오면 밖에 나가지 말고 창문을 닫아 두세요. 간판이나 전봇대 가까이는 피하고, 집이 낮거나 위험하면 대피소로 가세요.'],
  [['폭염', '더위', '더워'], '더울 때는 낮 12시부터 5시 사이 바깥 활동을 줄이고 물을 자주 드세요. 어지러우면 시원한 곳에서 쉬고 119에 도움을 청하세요.'],
  [['한파', '추위', '추워', '폭설', '눈이'], '추울 때는 옷을 여러 겹 입고 바깥 활동을 줄이세요. 눈길은 미끄러우니 천천히 걷고, 집 앞 눈은 쓸어 두세요.'],
]

const HELP =
  '이런 걸 물어보시면 바로 알려 드려요. 남은 지원금이 얼마인지, 지원금을 어디서 쓰는지, 결제 QR, 가까운 대피소, 받을 수 있는 지원금과 신청 방법, 신청 내역, 재난 때 할 일, 글자 크기와 쉬운 화면이에요.'

export function answerLocal(raw, ctx = {}) {
  const t = norm(raw)
  if (!t) return null
  const name = ctx.name ? `${ctx.name}님` : ''
  const needLogin = (what) => ({ speech: `${what} 로그인한 뒤에 알려 드릴 수 있어요. 내 정보에서 로그인해 주세요.`, to: '/login', go: '로그인하기' })

  // 인사·감사
  if (/^(안녕|하이|반가|여보세요)/.test(t)) return { speech: `안녕하세요${name ? `, ${name}` : ''}. ${HELP}` }
  if (has(t, '고마', '감사', '수고')) return { speech: '천만에요. 또 궁금한 게 있으면 언제든 말씀해 주세요.' }

  // 화면 설정
  if (has(t, '글자') || has(t, '글씨')) {
    if (has(t, '작게', '줄여', '작아')) return { speech: '글자를 한 단계 작게 했어요.', act: 'fontDown' }
    return { speech: '글자를 한 단계 크게 했어요. 더 크게 하려면 한 번 더 말씀해 주세요.', act: 'fontUp' }
  }
  if (has(t, '쉬운화면', '어르신화면', '크게보')) return { speech: '쉬운 화면으로 바꿨어요. 큰 글씨와 큰 버튼으로 보여 드려요.', act: 'senior' }
  if (has(t, '기본화면', '원래화면', '일반화면')) return { speech: '기본 화면으로 바꿨어요.', act: 'standard' }
  if (has(t, '읽어주기', '자동읽기', '소리로')) {
    if (has(t, '꺼', '끄', '그만')) return { speech: '자동으로 읽어 주기를 껐어요.', act: 'voiceOff' }
    return { speech: '자동으로 읽어 주기를 켰어요. 화면이 바뀌면 소리로 알려 드려요.', act: 'voiceOn' }
  }
  if (has(t, '화면읽어', '이화면', '화면설명')) return { speech: '지금 화면을 읽어 드릴게요.', act: 'readScreen' }

  // 날짜·시간
  if (has(t, '몇시', '시간이', '지금시간')) {
    const d = new Date()
    return { speech: `지금은 ${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}시 ${d.getMinutes()}분이에요.` }
  }
  if (has(t, '며칠', '날짜', '요일', '오늘이')) {
    const d = new Date()
    return { speech: `오늘은 ${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일이에요.` }
  }

  // 위급·전화
  if (has(t, '살려', '위급', '응급', '다쳤', '119', '불났', '쓰러')) return { speech: '위급하면 바로 119에 전화하세요. 아래 버튼을 누르면 119로 전화가 걸려요.', to: 'tel:119', go: '119 전화하기' }
  if (has(t, '전화', '상담', '문의', '연락처', '물어볼곳', '번호', '129', '110', '112')) return { speech: '복지와 지원금 상담은 보건복지상담센터 129, 정부 민원은 110, 불이 나거나 다치면 119, 범죄 신고는 112예요.', to: 'tel:129', go: '129 상담 전화' }

  // 재난 행동 요령 (‘어떻게’, ‘뭐 해야’와 같이 물을 때)
  const safety = SAFETY.find(([words]) => has(t, ...words))
  if (safety && has(t, '어떻게', '뭐해', '뭘해', '해야', '요령', '조심', '대처', '났어', '났대', '와요', '온대', '위험')) {
    return { speech: `${safety[1]} 가까운 대피소도 보여 드릴게요.`, to: '/shelters', go: '대피소 보기' }
  }

  // 대피소
  if (has(t, '대피', '피난', '피할곳', '숨을곳', '대피소')) return { speech: '가까운 대피소를 지도에서 보여 드릴게요.', to: '/shelters', go: '대피소 보기', auto: true }

  // 남은 돈
  if (has(t, '얼마', '잔액', '남은돈', '남았', '돈이있', '쓸수있는돈', '내돈', '지원금확인') && !has(t, '받을수', '신청', '예상')) {
    if (!ctx.loggedIn) return needLogin('남은 지원금은')
    if (!ctx.fund) return { speech: '아직 받은 지원금이 없어요. 지원금이 들어오면 알림으로 알려 드려요.', to: '/benefits', go: '받을 수 있는 지원금 보기' }
    const { balance = 0, totalGranted = 0 } = ctx.fund
    return {
      speech: `${name ? `${name}이 ` : ''}지금 쓸 수 있는 지원금은 ${won(balance)}이에요.${totalGranted > 0 ? ` 받은 지원금 ${won(totalGranted)} 중에 남은 돈이에요.` : ''}`,
      to: '/my/fund',
      go: '쓴 내역 보기',
    }
  }

  // 쓴 내역
  if (has(t, '내역', '썼', '쓴거', '사용기록', '결제기록', '어디에썼')) {
    if (has(t, '신청')) return appliedAnswer(ctx)
    if (!ctx.loggedIn) return needLogin('쓴 내역은')
    return { speech: '지원금을 받고 쓴 내역을 보여 드릴게요.', to: '/my/fund', go: '쓴 내역 보기', auto: true }
  }

  // 결제·QR
  if (has(t, 'qr', '큐알', '큐아르', '결제', '계산', '돈내', '바코드', '내는법', '어떻게내')) {
    return { speech: '결제 QR을 보여 드릴게요. 가게 계산대에서 이 화면을 보여 주시면 지원금으로 결제돼요.', to: '/qr', go: 'QR 보기', auto: true }
  }

  // 약국·병원
  if (has(t, '약국', '약사', '약을', '약살')) return { speech: '지원금을 쓸 수 있는 가까운 약국을 보여 드릴게요.', to: '/places?type=PHARMACY', go: '약국 보기', auto: true }

  // 신청 내역
  if (has(t, '신청한', '신청내역', '신청결과', '신청서', '낸거')) return appliedAnswer(ctx)

  // 사용 기한
  if (has(t, '언제까지', '기한', '유효', '만료', '사라져')) return { speech: '지원금은 주는 곳이 정한 기간 안에 써야 해요. 쓸 기간이 얼마 안 남으면 알림으로 미리 알려 드려요. 받은 지원금은 내 정보의 지원금 내역에서 볼 수 있어요.', to: '/my/fund', go: '지원금 내역 보기' }

  // 받을 수 있는 지원금 · 신청
  if (has(t, '지원', '혜택', '보조금', '수당', '복지', '신청', '받을수있', '더받', '연금', '급여')) {
    const topic = TOPICS.find((x) => x.words.some((w) => t.includes(norm(w))) || t.includes(norm(x.label)))
    if (has(t, '어떻게신청', '신청방법', '신청하는법', '신청하려면'))
      return { speech: '지원금 이름을 누르고 신청하기를 누르면, 조건 확인, 준비 서류, 신청서 작성, 내는 곳까지 차례로 도와 드려요. 먼저 받을 수 있는 지원금을 찾아 볼게요.', to: '/benefits/find', go: '지원금 찾기' }
    if (topic && !has(t, '받을수있', '뭐있', '어떤')) return { speech: `${topic.label} 관련 지원금을 찾아 드릴게요.`, to: `/benefits?tab=all&topic=${topic.key}`, go: `${topic.label} 지원금 보기`, auto: true }
    return suggestAnswer(ctx, topic)
  }

  // 가게 (어디서 쓸 수 있어?)
  if (has(t, '어디서', '어디에서', '가게', '사용처', '쓸수있는곳', '쓸데', '마트', '편의점', '시장', '식당', '밥', '가맹점', '근처', '주변')) {
    return { speech: '지원금을 쓸 수 있는 가까운 가게를 지도에서 보여 드릴게요.', to: '/places', go: '가게 보기', auto: true }
  }

  // 재난 낱말만 말했을 때 (예: "산불")
  if (safety) return { speech: `${safety[1]} 가까운 대피소도 보여 드릴게요.`, to: '/shelters', go: '대피소 보기' }


  // 알림
  if (has(t, '알림', '알람', '소식', '재난문자')) return { speech: '알림은 화면 오른쪽 위 종 모양 버튼을 누르면 볼 수 있어요. 지원금이 들어오거나 재난이 나면 거기로 알려 드려요.' }

  // 내 정보·로그인
  if (has(t, '로그아웃', '로그인', '내정보', '설정', '비밀번호', '회원')) return { speech: '내 정보 화면에서 로그인, 로그아웃과 화면 설정을 할 수 있어요.', to: '/my', go: '내 정보 보기', auto: true }

  // 홈
  if (has(t, '처음으로', '홈으로', '첫화면', '메인')) return { speech: '처음 화면으로 갈게요.', to: '/', go: '처음 화면', auto: true }

  // 날씨 (다온페이에는 날씨 정보가 없어요)
  if (has(t, '날씨', '비와', '비가와', '우산', '기온', '미세먼지')) return { speech: '날씨는 휴대폰 날씨 앱이나 기상콜센터 131에서 확인할 수 있어요. 호우나 태풍 같은 특보가 나오면 다온페이가 알림으로 알려 드려요.', to: 'tel:131', go: '131 기상콜센터' }

  // 도움말
  if (has(t, '뭐할수', '무엇을할', '뭘할', '도와줘', '도움', '사용법', '어떻게써', '어떻게사용', '기능', '할수있는게', '뭐야', '뭐예요')) return { speech: HELP }

  return null
}

function appliedAnswer(ctx) {
  const list = ctx.applied ?? []
  if (!list.length) return { speech: '아직 낸 신청서가 없어요. 받을 수 있는 지원금을 찾아 신청해 보세요.', to: '/benefits/find', go: '지원금 찾기' }
  const done = list.filter((x) => x.status === 'APPLIED').length
  const ready = list.length - done
  return {
    speech: `신청서가 ${list.length}개 있어요.${done ? ` 낸 신청서 ${done}개는 결과를 기다리는 중이에요.` : ''}${ready ? ` 아직 안 낸 신청서가 ${ready}개 있어요.` : ''}`,
    to: '/benefits/applied',
    go: '신청 내역 보기',
  }
}

function suggestAnswer(ctx, topic) {
  const s = ctx.suggest
  if (!ctx.loggedIn) return { speech: '로그인하면 내 상황에 맞는 지원금을 바로 골라 드려요. 지금은 지원금 찾기에서 나이와 사는 곳으로 찾아볼 수 있어요.', to: '/benefits/find', go: '지원금 찾기' }
  if (!s || s.loading) return { speech: '받을 수 있는 지원금을 찾아 볼게요.', to: '/benefits', go: '지원금 보기', auto: true }
  let items = s.items
  if (topic) items = items.filter(({ it }) => topic.words.some((w) => `${it.serviceName}${it.summary}${it.target}`.includes(w)))
  if (!items.length) {
    if (!s.hasAge) return { speech: '나이와 사는 곳을 알려 주시면 신청할 수 있는 지원금을 바로 골라 드려요.', to: '/benefits/find', go: '내 정보로 찾기' }
    return { speech: `지금 바로 신청할 수 있는${topic ? ` ${topic.label}` : ''} 지원금은 찾지 못했어요. 전체 지원금에서 더 찾아볼게요.`, to: topic ? `/benefits?tab=all&topic=${topic.key}` : '/benefits?tab=all', go: '전체 지원금 보기' }
  }
  const first = items[0].it
  const e = expectedOf(first, s.profile)
  const names = items.slice(0, 3).map(({ it }) => it.serviceName).join(', ')
  return {
    speech: `지금 신청할 수 있는 지원금이 ${items.length}개 있어요. ${names}${items.length > 3 ? ' 등' : ''}이에요. ${first.serviceName}${e && e.kind !== 'unknown' ? `의 예상 지원금은 ${e.main}이에요.` : '부터 보시면 좋아요.'}`,
    to: `/benefits/${first.serviceId}`,
    go: `${first.serviceName} 보기`,
  }
}

// 서버 답을 화면 이동으로 바꾸기
export const SERVER_GO = {
  NEARBY_SHELTERS: ['/shelters', '대피소 보기'],
  AVAILABLE_PLACES: ['/places', '가게 보기'],
  SHOW_QR: ['/qr', 'QR 보기'],
  USAGE_HISTORY: ['/my/fund', '쓴 내역 보기'],
}

// 아무것도 못 찾았을 때: 지원금에서 그 말로 찾아 주고, 할 수 있는 일도 알려 줘요
export const fallbackAnswer = (raw) => {
  const q = String(raw).trim()
  const short = q.length <= 12 && q.split(/\s+/).length <= 2
  return short
    ? { speech: `"${q}"(으)로 지원금을 찾아 볼게요. 다른 것도 궁금하면 다시 말씀해 주세요. ${HELP}`, to: `/benefits?tab=all&q=${encodeURIComponent(q)}`, go: `"${q}" 지원금 찾기` }
    : { speech: HELP }
}

export const VOICE_EXAMPLES = ['남은 돈 얼마야?', '어디서 쓸 수 있어?', '받을 수 있는 지원금 알려줘', '내 주변 대피소 알려줘', '결제 QR 보여줘', '산불 나면 어떻게 해?']
