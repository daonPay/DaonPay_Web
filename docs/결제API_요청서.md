# 다온페이 결제 API 요청서 (가게 QR → 손님 폰 결제)

> 작성: 프론트엔드 (DaonPay_Web_Simple) · 2026-11-30
> 대상: DaonPay_Server (main `71c4952` 기준)

## 1. 왜 필요한가

시연에서 **토스처럼** 결제를 보여 주려고 합니다.

1. 가게 단말기에서 금액을 넣고 **결제 QR**을 띄운다
2. 손님이 휴대폰으로 QR을 찍는다 → 결제 화면이 열린다
3. 손님이 "결제하기"를 누르면 **재난지원금 잔액에서 빠지고**, 단말기에 "결제 완료"가 뜬다

지금 서버에는 이 중 3번이 없습니다.

- `SupportFund`에 `grant()`(더하기)만 있고 **빼는 기능이 없음**
- `POST /api/qr/verify`는 "결제 가능" **판정만** 하고 금액·차감·결제 기록이 없음

프론트 화면은 아래 API 모양대로 **이미 만들어 두었습니다.** 서버에 생기면 코드 수정 없이 바로 동작합니다.

## 2. 전체 흐름

```
[가게 단말기]                         [서버]                              [손님 폰]
금액 입력 ─ POST /payment-requests ─▶ 결제요청 생성(PENDING, 3분)
QR 표시 ◀── { requestCode, ... } ────
  QR 내용 = https://<웹주소>/pay/<requestCode>
                                                          ◀── QR 찍기 → /pay/<requestCode> 열림
                                       GET /payment-requests/{code} ◀── 금액·가게 확인
                                       POST /payment-requests/{code}/pay ◀── 결제하기
                                       잔액 차감 + 결제 기록, 요청 PAID
2초마다 GET .../status ────────────▶ { status: PAID } → "결제 완료"
```

## 3. API

공통: 응답 형식과 오류 형식(`{ code, message }`)은 지금 서버 규칙 그대로입니다.

### 3-1. 결제 요청 만들기 (가게 단말기)

`POST /api/payment-requests`

- 인증: 단말기 헤더 `X-Terminal-Code`, `X-Terminal-Secret` (기존 `/api/qr/verify`와 같은 방식, JWT 없음)
- 요청
  ```json
  { "amount": 23500 }
  ```
- 응답 `201`
  ```json
  {
    "requestCode": "PR7XK2",
    "amount": 23500,
    "placeId": 1,
    "placeName": "새싹마트",
    "status": "PENDING",
    "expiresAt": "2026-11-30T10:03:00Z"
  }
  ```
- 규칙
  - `placeId`는 단말기에 등록된 사용처
  - 사용처가 `OPEN`이 아니면 `403` (`PLACE_UNAVAILABLE` 같은 코드)
  - `amount`는 1원 이상, 상한은 팀에서 정하기 (예: 1,000만 원)
  - 유효 시간 3분 추천
  - `requestCode`는 추측하기 어려운 값 (URL에 들어가므로 영문·숫자)

### 3-2. 결제 상태 확인 (가게 단말기, 2초마다 호출)

`GET /api/payment-requests/{requestCode}/status`

- 인증: 단말기 헤더 (자기 단말기가 만든 요청만)
- 응답 `200`
  ```json
  { "requestCode": "PR7XK2", "status": "PAID", "paidAt": "2026-11-30T10:01:12Z", "paymentId": 301 }
  ```
- `status`: `PENDING` | `PAID` | `CANCELED` | `EXPIRED`

### 3-3. 결제 요청 취소 (가게 단말기)

`POST /api/payment-requests/{requestCode}/cancel`

- 인증: 단말기 헤더
- `PENDING`일 때만 `CANCELED`로 바뀜. 응답은 3-2와 같은 모양

### 3-4. 결제 요청 보기 (손님)

`GET /api/payment-requests/{requestCode}`

- 인증: 사용자 JWT
- 응답 `200`
  ```json
  {
    "requestCode": "PR7XK2",
    "amount": 23500,
    "placeId": 1,
    "placeName": "새싹마트",
    "category": "MERCHANT",
    "status": "PENDING",
    "expiresAt": "2026-11-30T10:03:00Z"
  }
  ```
- 없는 코드면 `404`

### 3-5. 결제하기 (손님)

`POST /api/payment-requests/{requestCode}/pay`

- 인증: 사용자 JWT
- 요청 본문 없음
- 응답 `200`
  ```json
  {
    "paymentId": 301,
    "amount": 23500,
    "placeName": "새싹마트",
    "balanceAfter": 696500,
    "paidAt": "2026-11-30T10:01:12Z"
  }
  ```
- 오류 (프론트는 `message`를 그대로 보여 줍니다)

  | 상황 | 상태 코드 | 예시 code |
  |---|---|---|
  | 잔액 부족 | 409 | `PAYMENT_INSUFFICIENT_BALANCE` |
  | 이미 결제됨 / 취소됨 | 409 | `PAYMENT_REQUEST_CLOSED` |
  | 시간 지남 | 410 또는 409 | `PAYMENT_REQUEST_EXPIRED` |
  | 사용처가 지금 결제 불가 | 403 | `PLACE_UNAVAILABLE` |
  | 지원금 지갑 없음 | 404 | `SUPPORT_FUND_001` (기존) |

### 3-6. (선택) 내 결제 내역

`GET /api/payments/me?page=0&size=20` → `{ content: [{ paymentId, amount, placeName, paidAt }], totalElements, totalPages, page, size }`

생기면 사용자 앱에 "결제 내역"을 붙이겠습니다.

## 3-7. 손님이 QR을 보여 주는 방식 — 반영 완료 (main `6942c12`)

`POST /api/qr/verify`에 `purchaseAmount`가 추가되어 **승인 시 잔액 차감**이 됩니다. 프론트 연결도 끝났습니다.

- QR 내용: `daonpay-qr:<금액>:<qrToken>` → 단말기가 금액을 읽어 `purchaseAmount`로 보냄
- 손님 화면의 "결제 완료"는 `GET /api/support-funds/me`를 2초마다 확인해서 잔액이 줄면 띄웁니다 (다른 기기여도 동작)
- (선택) `GET /api/qr/{qrToken}/status`가 있으면 잔액 비교 대신 정확한 결제 상태로 바꿀 수 있어요

## 4. 서버 구현 메모

- **`SupportFund.use(long amount)` 추가:** 잔액보다 크면 예외, 아니면 `balance -= amount`
- **동시성:** 같은 요청을 두 번 눌러도 한 번만 빠지게, 결제 처리에서 요청과 지갑을 **비관적 락**(`@Lock(PESSIMISTIC_WRITE)`)으로 잡거나 상태 조건부 업데이트
- **결제 기록:** `Payment` (id, userId, placeId, terminalId, amount, paidAt) 엔티티 하나면 충분합니다
- **시간 지남 처리:** 조회할 때 `expiresAt`이 지났으면 `EXPIRED`로 취급
- **SecurityConfig:** 기존 `/api/qr/verify`처럼 단말기용 3개는 `permitAll` + 헤더 검사(`terminalService.checkCredentials`), 손님용 2개는 `authenticated()`
  - 단말기용: `POST /api/payment-requests`, `GET /api/payment-requests/*/status`, `POST /api/payment-requests/*/cancel`
  - 손님용: `GET /api/payment-requests/*`, `POST /api/payment-requests/*/pay`

## 5. 프론트 쪽 연결 위치 (참고)

- API 호출: `src/api/endpoints.js` → `paymentApi`
- 단말기 결제 받기: `src/pages/terminal/ChargePanel.jsx`
- 손님 결제 화면: `src/pages/qr/PayPage.jsx` (`/pay/:requestCode`)
- 서버에 API가 없을 때는 단말기가 사용처·금액만 담은 **임시 QR**(`/pay?place=&amount=`)을 띄우고, 손님 화면은 "결제하기" 직전까지만 보입니다.
