// 지원금 찾기: 이름뿐 아니라 설명·대상·기준까지 같이 봐요 (서버 keyword 검색은 이름만 봐요)
// 글자 치기 어려운 분을 위해 자주 찾는 주제를 버튼으로 둬요. 주제마다 같이 찾을 말을 묶었어요.
export const TOPICS = [
  { key: 'disaster', label: '재난·피해', icon: 'flood', words: ['재난', '재해', '피해', '산불', '호우', '태풍', '지진', '화재', '구호', '복구', '이재민'] },
  { key: 'living', label: '생활비', icon: 'wallet', words: ['생계', '생활', '긴급복지', '기초생활', '수당', '급여', '위기'] },
  { key: 'medical', label: '병원비', icon: 'cross', words: ['의료', '병원', '치료', '건강', '진료', '약'] },
  { key: 'housing', label: '집·주거', icon: 'home', words: ['주거', '주택', '임대', '월세', '전세', '집수리', '에너지', '난방'] },
  { key: 'senior', label: '어르신', icon: 'user', words: ['노인', '어르신', '고령', '65세', '기초연금', '독거'] },
  { key: 'child', label: '아이·청소년', icon: 'gift', words: ['아동', '아이', '자녀', '청소년', '출산', '양육', '보육', '학생'] },
  { key: 'job', label: '일자리', icon: 'bag', words: ['취업', '일자리', '실업', '구직', '고용', '청년'] },
]

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, '')

// it: toBenefit 모양. text: 사용자가 친 말, topic: TOPICS의 key
export function matchBenefit(it, text, topic) {
  const hay = norm([it.serviceName, it.summary, it.purpose, it.target, it.criteria, it.supportType, it.content, it.agency].join(' '))
  if (topic) {
    const t = TOPICS.find((x) => x.key === topic)
    if (t && !t.words.some((w) => hay.includes(norm(w)))) return false
  }
  const q = norm(text)
  if (!q) return true
  // 띄어 쓴 낱말이 모두 들어 있으면 찾은 걸로 봐요 ("노인 병원" → 노인 + 병원)
  return String(text)
    .trim()
    .split(/\s+/)
    .every((w) => hay.includes(norm(w)))
}
