# 지원금 내역 API 요청서

## 왜 필요한가요

사용자 화면의 **지원금 내역**(`/my/fund`)에서 받은 지원금과 쓴 돈을 건별로 보여 주려고 해요.

지금 서버(main `f021dc2`)에서 받을 수 있는 건 `GET /api/support-funds/me`의 합계(`totalGranted`, `balance`)뿐이에요. 언제 얼마를 받았고 어디서 얼마를 썼는지는 알 수 없어요.

- `SupportFund.grant()`는 합계만 늘리고 지급 기록을 남기지 않아요.
- 결제 기록은 `qr_verifications`에 있지만 단말기 기준이라 사용자가 조회할 API가 없어요.

그래서 지금 프론트는 잔액을 확인할 때마다 달라진 금액을 **그 기기에만** 기록해 보여 주고 있어요. 서버 API가 생기면 프론트는 코드 수정 없이 서버 내역을 먼저 써요.

## 요청 API (스웨거에 이미 있는 모양 그대로)

```
GET /api/wallets/me/transactions?transactionType=&page=0&size=50
Authorization: Bearer <accessToken>
```

`transactionType`은 선택이고, 값은 `SUPPORT_PAYMENT`(지원금 받음), `PAYMENT`(사용), `REFUND`(결제 취소), `ADJUSTMENT`(조정)예요.

응답 (스웨거 `TransactionPage`):

```json
{
  "content": [
    { "transactionId": 3, "transactionType": "PAYMENT", "amount": 23500, "balanceAfter": 720000, "createdAt": "2026-11-30T05:12:00Z",
      "placeName": "새싹마트" },
    { "transactionId": 1, "transactionType": "SUPPORT_PAYMENT", "amount": 1000000, "balanceAfter": 1000000, "createdAt": "2026-11-20T00:00:00Z" }
  ],
  "page": 0, "size": 50, "totalElements": 2, "totalPages": 1
}
```

- 최신순으로 정렬해 주세요.
- `amount`는 항상 양수로 주세요. 받았는지 썼는지는 `transactionType`으로 구분해요.
- `placeName`(결제한 가게 이름)은 스웨거에 없는 필드라 있으면 좋고, 없어도 돼요.
- 지원금 지갑이 없는 사용자는 404 대신 빈 목록(`content: []`)이면 좋아요.

## 구현 제안

1. `support_fund_transactions` 테이블을 만들어요: `id`, `user_id`, `type`, `amount`, `balance_after`, `terminal_id`(nullable), `qr_verification_id`(nullable), `created_at`.
2. `SupportFundService.grant()`에서 지급 후 `SUPPORT_PAYMENT` 한 줄을 저장해요.
3. `deductForPurchase()`에서 차감에 성공하면 `PAYMENT` 한 줄을 저장해요. 같은 트랜잭션 안이라 결제와 기록이 함께 처리돼요.
4. `GET /api/wallets/me/transactions`에서 로그인한 사용자의 기록을 페이지로 돌려줘요.

---

# 추가 요청: 어떤 지원금인지 (지급 정보)

사용자 화면 '내 지원금'에서 받은 지원금마다 **지원금 이름, 재난 종류, 지급 기관, 사용 기한, 안내 문구**를 보여 주고 있어요.
관리자 화면의 지원금 지급에서 이 내용을 입력받는데, 서버에 저장할 곳이 없어서 지금은 관리자가 지급한 그 브라우저에만 남아요. 다른 기기(사용자 휴대폰)에서는 보이지 않아요.

## 1. 지급 요청에 필드 추가

```
POST /api/support-funds/{userId}/grants
{
  "amount": 300000,
  "programName": "침수 피해 복구지원금",   // 선택, 최대 40자
  "disasterType": "FLOOD",                 // 선택: FLOOD, TYPHOON, EARTHQUAKE, FIRE, HEAVY_SNOW, HEAT_WAVE, LANDSLIDE, ETC
  "organization": "대구광역시 달성군",      // 선택, 최대 30자
  "expiresAt": "2026-12-31",               // 선택, 사용 기한 (날짜)
  "memo": "집중호우 피해 가구에 드리는 지원금이에요." // 선택, 최대 200자
}
```

## 2. 내가 받은 지원금 목록

```
GET /api/support-funds/me/grants
Authorization: Bearer <accessToken>
```

```json
[
  { "grantId": 2, "amount": 300000, "programName": "침수 피해 복구지원금", "disasterType": "FLOOD",
    "organization": "대구광역시 달성군", "expiresAt": "2026-12-31", "memo": "집중호우 피해 가구에 드리는 지원금이에요.",
    "grantedAt": "2026-12-01T03:55:58Z" }
]
```

- 최신순 배열(또는 `content` 페이지)이면 돼요. 프론트는 둘 다 읽어요.
- 지급 기록 테이블(`support_fund_grants`)을 만들고, `grant()`에서 한 줄씩 저장하면 돼요. 위 거래 내역의 `SUPPORT_PAYMENT`와 같은 테이블로 합쳐도 괜찮아요.

이 API가 생기면 프론트는 서버 내용을 먼저 보여 줘요. 프론트를 따로 고치지 않아도 돼요.
