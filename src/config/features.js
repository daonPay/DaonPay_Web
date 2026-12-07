// 서버(DaonPay_Server main)에 아직 없는 기능은 꺼 둬요.
// 백엔드에 API가 생기면 true 로 바꾸면 화면과 메뉴가 바로 나타나요.
// (화면 코드는 daonPaySwagger.yaml 명세대로 만들어져 있어요)
export const FEATURES = {
  disasters: false, // GET /disasters — 홈의 진행 중 재난 배너
  benefits: false, // /support-programs, /matches, /applications — 지원금 찾기·신청
  fundGrants: false, // GET /support-funds/me/grants — 받은 지원금 건별 정보 (없으면 이 기기 기록, 서버가 405를 줘서 콘솔에 빨간 줄이 떠요)
  fundTransactions: false, // GET /wallets/me/transactions — 쓴 내역·받은 내역 (없으면 이 기기 기록)
  mapSearch: false, // GET /map/places/search — 내 주변 등록 장소 (없으면 주소로 위치를 찾아요)
  userMe: false, // GET/PATCH /users/me, /users/me/income-assessment — 서버 fix/main-api-sync 브랜치가 main에 합쳐지면 true
  notifications: true, // /notifications/me — 알림 (서버 main에 있어요: 위성사진 위험 분석 → 그 지역 회원에게 위험 안내)
}
