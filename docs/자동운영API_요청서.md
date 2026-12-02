# 자동 운영 API 요청서 (프론트 → 백엔드)

4차 멘토링 "서비스 운영 자동화" 피드백 반영입니다.

> 관리자가 지원금 금액과 사용처 정보를 수동으로 관리하는 현재 방식의 한계 검토 / 공공데이터 API 등을 활용한 자동화 가능성 검토 / 관리자가 지속적으로 개입하지 않아도 최신 정보를 제공할 수 있는 서비스 구조

관리자 화면 **자동 운영**(`/admin/auto`)은 만들어 두었습니다. 아래 API가 생기면 프론트는 고치지 않고 바로 연결됩니다. API가 없으면 화면에 "서버 준비 중" 안내가 뜹니다.

## 1. 구조

```
[정부 공공데이터 API] ──(서버 @Scheduled, 서비스 키는 환경변수)──▶ [우리 DB: places, support programs …]
                                                                     ▲
[관리자 화면 /admin/auto] ── 켜기/끄기 · 지역 고르기 · 지금 실행 · 기록 ──┘
```

- 정부 API는 서비스 키가 필요하고, 브라우저에서 직접 부를 수 없습니다(CORS). 그래서 **반드시 서버가** 받아 옵니다.
- 같은 대상을 다시 받아도 중복으로 들어가지 않게 **출처 ID로 upsert** 합니다.

## 2. 작업 4가지

| job | 하는 일 | 원천 데이터 | 주기 (제안) |
|---|---|---|---|
| `PLACES` | 고른 지역의 약국·편의점·슈퍼마켓을 사용처로 등록·수정하고, 원천에서 사라진(폐업) 가게는 `CLOSED` 처리 | 소상공인시장진흥공단_상가(상권)정보 (data.go.kr 15012005) | 매일 03:00 |
| `SHELTERS` | 고른 지역의 민방위 대피시설을 `SHELTER`로 등록, 운영하지 않는 곳은 `CLOSED` | 행정안전부_민방위대피시설 조회서비스 (data.go.kr 15155067) | 매주 월 04:00 |
| `DISASTERS` | 새 긴급재난문자의 지역·재난 종류로 기존 **AI 사용처 제안**(`/admin/whitelist-proposals`)을 자동 생성. `autoApply`가 켜져 있으면 바로 승인 | 행정안전부_긴급재난문자 (재난안전데이터 공유플랫폼 safetydata.go.kr) | 5분마다 |
| `PROGRAMS` | 재난·생활안정 관련 지원금을 **`SupportProgram`(이미 만든 지원사업 테이블)** 에 등록·수정, 원천에서 사라진 사업은 `active=false` | 행정안전부_대한민국 공공서비스(혜택) 정보 (data.go.kr 15113968) | 매일 05:00 |

### 원천별 메모 (정확한 오퍼레이션 이름과 코드는 각 활용가이드로 확인해 주세요)

- **상가(상권)정보:**
  - 주는 항목은 상가업소번호, 상호명, 지점명, 업종 대/중/소분류, 시도명, 시군구명, 도로명주소, 경도, 위도예요.
  - 업종코드는 대 2자리, 중 4자리, 소 6자리예요. 약국·편의점·슈퍼마켓 소분류 코드만 걸러 주세요.
  - `상가업소번호`를 `sourceId`로 쓰면 다시 받아도 중복되지 않아요.
  - 시도명과 시군구명이 이미 나뉘어 있어서, 우리 `sido`·`sigungu`에 바로 넣을 수 있어요. 카카오에서 가져올 때 있었던 세종시 주소 문제가 없어요.
- **민방위 대피시설:** 시설명, 시설구분, 주소, 위치(지상·지하), 면적, 최대 수용인원, 운영상태, 좌표를 줘요. 운영상태로 열기/닫기를 정해 주세요.
- **긴급재난문자:**
  - 발송일시, 수신지역, 재난 종류, 단계(안전안내·긴급재난·위급재난), 내용을 줘요.
  - 수신지역 문자열("대구광역시 달성군")을 시도·시군구로 나눠 제안 생성 API의 `region`에 넣어 주세요.
  - 이미 처리한 문자는 일련번호로 건너뛰어 주세요.
- **AI 모델:** 서버에 이미 `POST /api/ai/damage/analyze`(#36)가 있어요.
  - 재난문자가 들어오면 이 분석을 불러 위험도를 받아요.
  - 기준점 이상일 때만 제안을 만들거나 자동 승인하면, "AI가 서비스에서 어떤 역할을 하나요?"에 답이 돼요.
  - 분석 서버가 꺼져 있으면 지금의 규칙 기반 제안으로 대신해 주세요.
- **공공서비스(혜택) → `SupportProgram`:**
  - `서비스ID` → `sourceId`(새 컬럼, unique), `서비스명` → `name`
  - 지원조건 `JA0110`·`JA0111` → `minAge`·`maxAge` (없으면 0·150)
  - 중위소득 구간 `JA0201~0205` 중 Y인 가장 높은 구간 → `maxIncomeBracket`. 0~50% → `LOW`, 51~75% → `LOWER_MIDDLE`, 76~100% → `MIDDLE`, 101~200% → `UPPER_MIDDLE`, 200% 초과 또는 표시 없음 → `HIGH`. 이 매핑은 팀에서 정한 기준이라 발표 때 설명할 수 있게 문서로 남겨 주세요.
  - 소관기관이 중앙부처면 `region = ALL`, 지자체면 그 시·도 정식 이름
  - 상세 항목(지원대상, 지원내용, 선정기준, 신청방법, 신청기한, 구비서류, 문의처, 온라인신청사이트URL)은 `지원금조회API_요청서.md` 3-2의 필드로 저장

## 3. DB 변경 (제안)

- `places`:
  - `source` (`MANUAL` | `KAKAO` | `PUBLIC_STORE` | `PUBLIC_SHELTER`)
  - `source_id`
  - `last_synced_at`
  - `latitude`, `longitude`. 지금 Place에 좌표가 없어서 프론트가 주소로 좌표를 찾고 있어요. 원천에 좌표가 있으니 저장해 주시면 지도가 정확하고 빨라져요.
  - unique 제약 `(source, source_id)`
- `automation_jobs`: `job`(PK), `enabled`, `regions`(JSON 또는 별도 테이블), `auto_apply`, `last_run_at`, `last_result`(JSON), `last_error`
- `automation_logs`: `id`, `job`, `run_at`, `trigger`(`SCHEDULE`|`MANUAL`), `added`, `updated`, `closed`, `skipped`, `failed`, `message`
- `disaster_alerts`: `id`, `source_sn`(unique), `sent_at`, `region`, `type`, `level`, `message`, `risk_score`(AI), `actions`(JSON)
- `support_program`: `source`, `source_id`(unique), `last_synced_at`, 그리고 `지원금조회API_요청서.md` 3-2의 상세 필드

## 4. 관리자 API (모두 ADMIN만)

### 작업 목록

```
GET /api/admin/automation
```

```json
[
  {
    "job": "PLACES",
    "enabled": true,
    "schedule": "매일 03:00",
    "regions": ["대구광역시"],
    "autoApply": null,
    "lastRunAt": "2026-12-02T18:00:00Z",
    "lastResult": { "added": 128, "updated": 6, "closed": 3, "skipped": 0, "failed": 0 },
    "lastError": null,
    "totalManaged": 1342
  }
]
```

`totalManaged`는 이 작업으로 관리 중인 곳의 수예요. 예: `source = PUBLIC_STORE`인 places 수.

### 설정 바꾸기

```
PATCH /api/admin/automation/{job}
{ "enabled": true, "regions": ["대구광역시", "경상북도"], "autoApply": false }
```

보낸 항목만 바꿔 주세요. 바뀐 작업 하나를 위 목록 모양으로 돌려주면 돼요.

### 지금 실행

```
POST /api/admin/automation/{job}/run
→ { "runAt": "…", "added": 2, "updated": 1, "closed": 0, "skipped": 0, "failed": 0, "message": null }
```

- 오래 걸리면 202로 받고 비동기로 처리해도 돼요. 프론트는 끝나면 목록을 새로 불러옵니다.
- 시연할 때는 지역을 한 곳(대구 달성군 등)으로 좁혀서 빨리 끝나게 해 주세요.

### 실행 기록

```
GET /api/admin/automation/{job}/logs?page=0&size=10
→ { "content": [ { "logId": 1, "runAt": "…", "trigger": "SCHEDULE", "added": 128, "updated": 6, "closed": 3, "failed": 0, "message": null } ], … }
```

### 감지한 재난문자

```
GET /api/admin/disaster-alerts?page=0&size=10
→ { "content": [ {
      "alertId": 1, "sentAt": "…", "region": "대구광역시 달성군", "type": "호우", "level": "긴급재난",
      "message": "…",
      "actions": [ { "type": "PROPOSAL_CREATED", "count": 3 } ]
    } ], … }
```

`actions[].type`은 `PROPOSAL_CREATED`, `AUTO_APPROVED`, `PROGRAM_LINKED`, `NONE` 중 하나예요.

### 사용처 응답에 한 줄 추가

`GET /api/places` 응답 항목에 `source`를 넣어 주세요. 관리자 사용처 목록에서 자동으로 들어온 곳에 "자동" 표시가 붙어요.

## 5. 지켜야 할 것

- **서비스 키:** 서비스 키는 `PUBLIC_DATA_SERVICE_KEY` 같은 환경변수로만 두고, 깃허브와 프론트로 나가지 않게 해 주세요.
- **트래픽:** 개발계정은 하루 호출 수 제한이 있어요(보통 10,000건). 지역을 고른 곳만, 페이지 단위로 받아 주세요.
- **실패 처리:** 한 건이 실패해도 작업 전체가 멈추지 않게 건별로 잡고, 실패 수와 메시지를 기록에 남겨 주세요.
- **수동 등록 보호:** 자동으로 닫는 대상은 `source`가 자동인 곳만이에요. 관리자가 직접 등록한 곳(`MANUAL`)은 건드리지 않아요.
- **카카오 키:** 카카오 장소 검색 키는 지금처럼 관리자의 "실제 장소 가져오기" 화면에서만 써요.
