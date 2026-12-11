// 앱이 직접 여는 지역 재난 지원금 (서버 지원사업 목록에 아직 없는 것)
// 서버 지원사업(SupportProgram)은 시·도까지만 나눌 수 있어서, 시·군·구 하나만 받는 지원금은 여기에서 더해요.
// 모양은 서버 지원사업과 같아요 (api/endpoints.js toBenefit이 그대로 바꿔 줘요).
//   local: true  → 신청 방법에 '다온페이로 바로 신청'이 생겨요 (pages/benefits/BenefitApplyPage)
//   conditions.district → 그 시·군·구에 사는 회원만 '받을 가능성 높음'이 돼요 (lib/benefitMatch)
// 지급은 관리자 웹의 '이 지역 주민에게 지원금 보내기'(지역 지급)로 해요. 이름을 같게 맞춰 두었어요.
export const LOCAL_PROGRAMS = [
  {
    id: 'local-uiseong-wildfire',
    name: '의성군 산불 피해 긴급 지원금',
    region: '경상북도',
    minAge: 0,
    maxAge: 0,
    maxIncomeBracket: null,
    description:
      '경상북도 의성군에서 산불(화재)로 집이나 생계에 피해를 입은 주민에게 주는 긴급 지원금이에요. 다온페이에서 신청서를 내면, 피해를 확인한 뒤 다온페이로 바로 들어와요.',
    eligibleTarget: '경상북도 의성군에 사는 분 중 산불(화재)로 집·가게·농사에 피해를 입은 분',
    applicationConditions: '피해 사실을 확인한 뒤 지급해요. 피해 사진이 있으면 함께 보여 주세요.',
    documents: '신분증 (주민등록증, 운전면허증 등)\n피해 사진이나 피해 신고 확인서',
    receptionAgency: '의성군청이나 사는 곳의 읍·면 행정복지센터',
    agency: '다온페이 · 의성군 산불 긴급 지원',
    expectedAmount: 300_000,
    amountText: '한 사람에 30만 원 (다온페이로 지급)',
    conditions: { district: '의성군' },
    local: true,
  },
]

export const isLocalProgram = (id) => LOCAL_PROGRAMS.some((p) => p.id === String(id))
export const localProgram = (id) => LOCAL_PROGRAMS.find((p) => p.id === String(id))
// 지역으로 걸러요 (지역을 안 주면 모두)
export const localProgramsFor = (region) => LOCAL_PROGRAMS.filter((p) => !region || p.region === 'ALL' || p.region === region)
