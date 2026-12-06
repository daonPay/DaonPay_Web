// 서버(DaonPay_Server main)에 아직 없는 기능은 꺼 둬요.
// 백엔드에 API가 생기면 true 로 바꾸면 화면과 메뉴가 바로 나타나요.
// (화면 코드는 daonPaySwagger.yaml 명세대로 만들어져 있어요)
export const FEATURES = {
  disasters: false, // GET /disasters — 홈의 진행 중 재난 배너
  benefits: false, // /support-programs, /matches, /applications — 지원금 찾기·신청
  notifications: true, // /notifications/me — 알림 (서버 main에 있어요: 위성사진 위험 분석 → 그 지역 회원에게 위험 안내)
}
