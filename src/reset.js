// 시연용 '처음부터 보기': 주소 끝에 ?reset 을 붙이면 이 브라우저에 저장된 다온페이 기록을 지우고 첫 화면부터 시작해요.
//   지우는 것: 로그인, 고른 화면(기본/쉬운), 글자 크기, 내 조건, 신청서, 알림 읽음 등 (daonpay.로 시작하는 것)
//   남기는 것: 가게 단말기 로그인(daonpay.terminal), 관리자가 적은 지원금 이름(daonpay.grantInfo), 주소→좌표 기억(daonpay.geocode)
// 저장된 값을 읽는 다른 코드보다 먼저 실행돼야 해서 main.jsx 맨 위에서 불러요.
const KEEP = ['daonpay.terminal', 'daonpay.grantInfo', 'daonpay.geocode']
const url = new URL(window.location.href)
if (url.searchParams.has('reset')) {
  for (const store of [localStorage, sessionStorage]) {
    try {
      Object.keys(store)
        .filter((k) => k.startsWith('daonpay.') && !KEEP.some((x) => k.startsWith(x)))
        .forEach((k) => store.removeItem(k))
    } catch {
      /* 저장소를 못 쓰면 그냥 넘어가요 */
    }
  }
  window.location.replace('/')
}
