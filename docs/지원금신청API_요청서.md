# 지원금 신청·심사 API 요청서

프론트엔드 이예림 → 백엔드 서지수

지금 사용자가 앱에서 쓴 지원금 신청서는 **휴대폰(localStorage)에만** 저장돼요. 서버에 신청이 안 가서 관리자가 볼 수도, 승인할 수도 없어요.
아래 API가 생기면 이렇게 이어져요.

1. 사용자가 신청서를 내요.
2. 관리자가 '신청 심사' 화면에서 승인하거나 반려해요.
3. 승인하면 지갑에 지원금이 들어가고 알림이 가요.

프론트는 이 모양에 맞춰 화면을 만들어 둘게요.

- 사용자 API: 로그인한 회원 누구나 (`/api/benefit-applications/**`)
- 관리자 API: ADMIN만 (`/api/admin/benefit-applications/**`)

---

## 1. 저장할 것: `BenefitApplication`

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | Long | |
| `user` | User | 신청한 회원 |
| `programId` | Long | 신청한 지원사업 (`SupportProgram` id) |
| `status` | enum | `SUBMITTED`(심사 중) · `APPROVED`(승인·지급 완료) · `REJECTED`(반려) · `CANCELED`(사용자가 취소) |
| `method` | enum | `ONLINE` · `PHONE` · `VISIT` (사용자가 고른 신청 방법) |
| `applicantName` | String(50) | 신청인 이름 |
| `phone` | String(20), null 가능 | 연락처 |
| `address` | String(200) | 사는 곳 |
| `reasons` | List<String> | 신청 이유 (고른 것들). JSON 문자열로 저장해도 돼요 |
| `memo` | String(500), null 가능 | 더 적은 내용 |
| `documents` | List<String> | 챙겼다고 표시한 서류 이름 |
| `amount` | Long, null 가능 | 승인할 때 관리자가 정한 지급액 |
| `reviewComment` | String(500), null 가능 | 승인·반려 메모. 반려면 사유 |
| `submittedAt` | Instant | 낸 시각 |
| `updatedAt` | Instant | 마지막으로 고친 시각 |
| `reviewedAt` | Instant, null 가능 | 심사한 시각 |

- 한 회원은 같은 지원사업에 `SUBMITTED`나 `APPROVED`인 신청을 **하나만** 가질 수 있어요.
- `REJECTED`나 `CANCELED` 뒤에는 다시 낼 수 있어요.

### 응답 모양 (모든 API 공통)

```json
{
  "applicationId": 12,
  "programId": 3,
  "programName": "긴급복지지원",
  "status": "SUBMITTED",
  "method": "VISIT",
  "applicantName": "이예림",
  "phone": "010-1234-5678",
  "address": "대구광역시 북구",
  "reasons": ["생활비가 부족해요"],
  "memo": "",
  "documents": ["신분증", "통장 사본"],
  "amount": null,
  "reviewComment": null,
  "submittedAt": "2026-12-06T02:00:00Z",
  "updatedAt": "2026-12-06T02:00:00Z",
  "reviewedAt": null
}
```

관리자 응답에는 신청한 회원 정보도 함께 주세요.

```json
"user": { "userId": 7, "name": "이예림", "age": 72, "region": "대구광역시", "district": "북구", "incomeBracket": "LOW" }
```

---

## 2. 사용자 API

### 2-1. 신청 내기

```
POST /api/benefit-applications
{ "programId": 3, "method": "VISIT", "applicantName": "이예림", "phone": "010-1234-5678",
  "address": "대구광역시 북구", "reasons": ["생활비가 부족해요"], "memo": "", "documents": ["신분증"] }
→ 201 (응답 모양)
```

- 없는 `programId`면 404를 주세요.
- 같은 지원사업에 진행 중인 신청이 있으면 409를 주세요. 프론트는 "이미 신청한 지원금이에요"로 안내해요.

### 2-2. 내 신청 목록

```
GET /api/benefit-applications/me?status=SUBMITTED&page=0&size=20
→ 200 Page<응답 모양>
```

- 최신순으로 주세요.
- `status`를 빼면 전부 주세요.

### 2-3. 신청서 고치기

```
PATCH /api/benefit-applications/{id}
{ 2-1과 같은 필드 중 바꿀 것만 }
→ 200 (응답 모양)
```

- 내 신청이고 `SUBMITTED`일 때만 고칠 수 있어요. 아니면 409를 주세요.
- 남의 신청이면 403이나 404를 주세요.

### 2-4. 신청 취소

```
PATCH /api/benefit-applications/{id}/cancel
→ 200 (status: CANCELED)
```

`SUBMITTED`일 때만 취소할 수 있어요. 아니면 409를 주세요.

---

## 3. 관리자 API

### 3-1. 신청 목록

```
GET /api/admin/benefit-applications?status=SUBMITTED&programId=3&region=대구광역시&page=0&size=20
→ 200 Page<응답 모양 + user>
```

- 조건은 모두 선택이에요.
- 기본 정렬은 오래된 신청부터 주세요. 먼저 낸 사람부터 심사해요.

### 3-2. 신청 하나 보기

```
GET /api/admin/benefit-applications/{id}
→ 200 (응답 모양 + user)
```

### 3-3. 승인 또는 반려

```
PATCH /api/admin/benefit-applications/{id}/review
{ "approved": true,  "amount": 783000, "comment": "1인 가구 생계지원 1개월분" }
{ "approved": false, "comment": "소득 기준을 넘어요" }
→ 200 (응답 모양 + user)
```

- `SUBMITTED`가 아니면 409를 주세요. 두 번 지급하지 않게요.
- **승인할 때**
  - `amount`는 필수이고 0보다 커야 해요.
  - 상태를 `APPROVED`로 바꿔요.
  - 이미 있는 `supportFundService.grant(userId, amount)`로 지갑에 넣어 주세요. 지갑이 없으면 만들어서 넣어 주세요. 지역 지급의 `AreaGrantPayoutService.payOne`과 같은 방식이에요.
  - `notificationService.createGrantReceived(userId, amount)` 알림을 보내 주세요.
  - 아래 알림을 하나 더 보내 주세요.
    - 제목: "지원금 신청이 승인됐어요"
    - 내용: "긴급복지지원 783,000원이 들어왔어요"
    - `link`: `/my/fund`
- **반려할 때**
  - `comment`는 필수예요. 사용자에게 사유로 보여요.
  - 상태를 `REJECTED`로 바꿔요.
  - 알림을 보내 주세요.
    - 제목: "지원금 신청 결과를 알려 드려요"
    - 내용: 반려 사유
    - `link`: `/benefits/applied`
- 알림 `type`은 `NotificationType`에 `APPLICATION_RESULT`를 추가해서 써 주세요. 프론트 알림 창에서 아이콘과 이동을 이 값으로 정해요.

---

## 4. 프론트에서 바뀌는 것 (참고)

- 신청서를 '신청 마치기'로 내면 2-1을 불러요. 수정하기는 2-3을 불러요.
- '내 지원금' 화면과 '신청 내역' 화면은 2-2로 상태를 보여 줘요.
  - `SUBMITTED` → 심사 중
  - `APPROVED` → 지원금 받음
  - `REJECTED` → 반려 사유
- 관리자 화면에 '신청 심사' 메뉴를 추가해요. 3-1 목록에서 하나를 열고(3-2), 금액을 넣어 승인하거나 사유를 적어 반려해요(3-3).
- API가 없을 때(404)는 지금처럼 휴대폰에만 저장해요.

## 같이 있으면 좋은 것 (선택)

`SupportProgram`에 예상 금액 필드 2개를 추가해 주세요.

- `expectedAmount`: Long, 원 단위
- `amountText`: String. 예: "가구원 수에 따라 월 78만~264만 원"

이 값이 있으면 관리자가 승인할 때 금액 칸을 미리 채워 두고, 사용자 화면의 '예상 지원금'도 서버 값으로 보여 줘요.
