# 지역 지급 API 요청서 (위성 재난 감지 → 자동 지급)

프론트엔드 이예림 → 백엔드 서지수, AI 박지은

## 왜 필요한가요

지금은 관리자가 지원금이 필요한 사람에게 **한 명씩** 지급해요 (`POST /support-funds/{userId}/grants`).
다온페이의 핵심은 "신청하지 않아도 재난 직후 바로 받는 지원금"이에요. 그래서 아래 흐름이 필요해요.

1. 재난 전·후 위성사진을 AI가 비교해(이미 있는 `POST /api/ai/damage/risk/analyze`) 어느 시·군·구가 위험한지 찾아요.
2. 그 시·군·구에 산다고 **회원가입 때 적은 회원**을 모두 찾아요.
3. 그 회원 모두에게 지원금을 **한꺼번에** 넣어요. 자동 지급을 꺼 두면 '지급 대기'로 두고 관리자가 승인해요.

프론트 화면은 만들어 두었어요 (브랜치 `feat/auto-grant/#21`).
- 관리자 → 자동 운영: '위성 재난 감지 → 자동 지급' 카드, 맨 위 '재난 지역 지원금 지급' 목록(지급 대기 승인)
- 관리자 → AI 피해 분석 → 위성사진 변화 감지: 결과 아래 '이 지역 주민에게 지원금 보내기'
- 회원가입: 사는 곳 아래에 '시·군·구' 칸

서버에 API가 없으면(404) 화면은 안내 문구만 보여 줘요.

## 1. 회원가입에 시·군·구 추가

`POST /users/signup` 요청에 `district`가 새로 들어가요.

```json
{ "name": "김새싹", "email": "kim@test.com", "password": "password1",
  "age": 72, "region": "대구광역시", "district": "달성군", "incomeBracket": "LOW" }
```

- `region`: 시·도 (지금과 같아요)
- `district`: 시·군·구. 일반구가 있는 시는 시까지만 와요 (예: `수원시`, `창원시`). 세종은 `세종시`.
- 목록은 프론트 `src/api/districts.js`와 같아요.
- User 엔티티에 `district` 컬럼을 추가해 주세요. 이미 가입한 사람은 `null`이어도 돼요 (지역 지급 대상에서만 빠져요).

## 2. 지역 지급 API (ADMIN)

### 받을 회원 수 미리 보기

`GET /admin/area-grants/preview?region=경상북도&district=의성군`

```json
{ "region": "경상북도", "district": "의성군", "targetCount": 412 }
```

### 지역 지급 만들기

`POST /admin/area-grants`

```json
{
  "region": "경상북도",
  "district": "의성군",
  "disasterType": "WILDFIRE",
  "amountPerPerson": 300000,
  "programName": "의성군 산불 피해 긴급 지원금",
  "source": "MANUAL",
  "riskLevel": "HIGH"
}
```

- `source`: `MANUAL`(관리자가 직접) 또는 `SATELLITE`(자동 운영이 만듦)
- `MANUAL`은 관리자가 화면에서 한 번 더 확인하고 누른 것이라 **바로 지급**해 주세요 → `status: PAID`
- `SATELLITE`는 자동 운영의 `autoApply`가 켜져 있으면 바로 `PAID`, 꺼져 있으면 `PENDING`

응답 (`201`):

```json
{
  "areaGrantId": 8, "status": "PAID", "source": "MANUAL",
  "region": "경상북도", "district": "의성군", "disasterType": "WILDFIRE",
  "amountPerPerson": 300000, "targetCount": 412, "paidCount": 412, "totalAmount": 123600000,
  "riskLevel": "HIGH",
  "detectedAt": null, "createdAt": "2026-12-03T09:10:00Z"
}
```

### 목록

`GET /admin/area-grants?status=PENDING` (status 없으면 전체, 최신순)
→ `{ "content": [ 위와 같은 모양 ... ], "totalElements": 2, ... }` (배열로 줘도 돼요)

### 지급 대기 승인 / 반려

`PATCH /admin/area-grants/{id}/review` `{ "approved": true, "comment": "" }`
→ 승인하면 그때 회원들에게 지급하고 `status: PAID`, `paidCount` 채워서 돌려주세요. 반려면 `REJECTED`.

### 지급할 때 회원에게 남길 것

회원 한 명마다 기존 지급과 같은 기록을 남겨 주세요. 그래야 사용자 앱의 '받은 지원금'과 잔액에 바로 보여요.
- 지갑 잔액 증가 (`SUPPORT_PAYMENT` 거래)
- 받은 지원금 건 (`/support-funds/me/grants`): `programName`, `disasterType`, `amount`, `organization`(예: "다온페이 재난 지역 지급"), `grantedAt`, `expiresAt`
- 알림: "의성군 산불 피해 긴급 지원금 300,000원이 들어왔어요"
- 같은 회원이 같은 지역 지급을 두 번 받지 않게 `(areaGrantId, userId)`를 유일하게 해 주세요.

## 3. 자동 운영에 SATELLITE 작업 추가

기존 `/admin/automation` 목록에 작업 하나를 더해 주세요.

```json
{
  "job": "SATELLITE", "enabled": true, "schedule": "매일 06:00",
  "regions": ["경상북도", "대구광역시"],
  "autoApply": false,
  "amountPerPerson": 300000,
  "minRiskLevel": "HIGH",
  "lastRunAt": "2026-12-03T06:00:00Z", "lastResult": { "added": 1 }, "lastError": null,
  "totalManaged": 1284
}
```

- `regions`: 위성으로 살펴볼 시·도
- `amountPerPerson`, `minRiskLevel`(`HIGH` 또는 `MEDIUM`): `PATCH /admin/automation/SATELLITE`로 바꿀 수 있게 해 주세요
- `totalManaged`: 이 작업으로 지원금을 받은 회원 수 (화면에 '지원금 받은 회원 N명'으로 보여요)
- `lastResult.added`: 이번 실행으로 만든 지역 지급 건수

실행할 때 (`POST /admin/automation/SATELLITE/run` 또는 스케줄):
1. 지금 있는 시연용 자동 위성 감지(`DemoSatelliteAutoAnalysisScheduler`)처럼 전·후 위성사진을 `DisasterAiService.analyzeRisk`로 비교해요.
2. `risk_level`이 `minRiskLevel` 이상이면 위험 안내 알림과 함께 `source: SATELLITE`, `detectedAt`을 채워 지역 지급을 만들어요.
3. 같은 시·군·구에 최근 7일 안에 만든 지역 지급이 있으면 또 만들지 않아요.

본선 시연은 지금처럼 서버에 넣어 둔 전·후 샘플 사진(`demo-satellite/before.ppm`, `after.ppm`)으로 돌려도 괜찮아요.
