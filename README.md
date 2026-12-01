# DaonPay_Web_Simple

다온페이 재난지원금 사용 도우미 웹 (모바일 우선, 하늘색·파란색 심플 테마)

## API 명세 위치

- 스웨거 화면: 서버 레포(daonPay/DaonPay_Server) → Settings → Pages 맨 위 링크
- 명세 파일: 서버 레포 맨 위 `daonPaySwagger.yaml` (이 폴더에도 복사해 둠)
- 실제 구현 확인: 서버 레포 `src/main/java/.../domain/*/controller`

## 실행

    npm run dev

- 백엔드(기본 http://localhost:8080)를 켜 두세요. `/api` 요청은 vite가 서버로 넘겨요.
- 주소가 다르면 `.env.example`을 `.env`로 복사해 `VITE_API_PROXY`를 바꿔요.
- 서버 테스트 계정: 아이디 `test` (비밀번호는 서버 실행 시 설정한 APP_SEED_ACCOUNTS_PASSWORD)

## 연결된 API (서버 main 기준)

| 화면 | API |
|---|---|
| 로그인 / 가입 | POST /users/login, /users/signup |
| 홈·내 정보 잔액 | GET /support-funds/me |
| QR 결제 | POST /qr (60초 동안 유효) |
| 쓸 수 있는 곳 | GET /places, /places/{id}, /whitelists |
| 말로 찾기 | POST /voice/commands |

스웨거에는 있지만 서버에 아직 없는 재난·지원사업·매칭·신청·알림 화면은
`src/config/features.js`에서 꺼 두었어요. 서버에 생기면 true로 바꾸면 돼요.
