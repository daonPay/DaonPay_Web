# 지원금 조회 API 요청서 (프론트 → 백엔드)

4차 멘토링 과제 ② "지원금 목록 및 상세 조건 조회"의 프론트 화면(`/welfare`)은 만들어 두었습니다.
아래 모양으로 API를 만들어 주시면 프론트는 고치지 않고 바로 연결됩니다.

- 12/3까지: 나이 기준 목록·상세
- 12/4까지: 성별·세대주·자녀·혼자 사는지 조건 검색

## 1. 원천 데이터

행정안전부_대한민국 공공서비스(혜택) 정보 (data.go.kr/data/15113968, 개발·운영 자동승인)

| 오퍼레이션 | 쓰는 곳 |
|---|---|
| `/gov24/v3/serviceList` | 목록 (서비스명, 서비스목적요약, 소관기관명, 지원유형, 신청기한, 상세조회URL …) |
| `/gov24/v3/serviceDetail` | 상세 (지원대상, 선정기준, 지원내용, 신청방법, 구비서류, 접수기관명, 문의처, 온라인신청사이트URL …) |
| `/gov24/v3/supportConditions` | 판정 조건 (JA 코드 컬럼에 "Y") |

서비스 키는 서버 환경변수로만 두고, 프론트에는 내려 주지 않아 주세요.
원천 API를 매번 부르지 말고, 서버에서 하루 한 번 받아 DB에 저장하거나 캐시해 두면 빠르고 트래픽도 아낄 수 있어요. (멘토링 백엔드 피드백 "반복 조회 캐싱")

## 2. 요청 API

### 목록

```
GET /api/benefits?age=70&gender=FEMALE&householder=true&hasChildren=false&livesAlone=true&keyword=&page=0&size=20
```

| 파라미터 | 값 | 필수 |
|---|---|---|
| age | 만 나이 (숫자) | 권장 (없으면 전체) |
| gender | `MALE` / `FEMALE` | 선택 |
| householder | `true` / `false` | 선택 |
| hasChildren | `true` / `false` | 선택 |
| livesAlone | `true` / `false` | 선택 |
| keyword, page, size | | 선택 |

- 여러 파라미터는 하나의 요청 DTO로 받아 주세요. (멘토링 피드백 "Request Parameter를 DTO로")
- 나이에 명백히 맞지 않는 것은 서버에서 빼거나 뒤로 보내 주세요. 수가 많아서 전부 내려 주기 어렵습니다.
- 로그인 없이도 볼 수 있게 `GET /api/benefits/**`는 permitAll로 열어 주세요. (가입 없이 둘러보기)

응답 (페이지):

```json
{
  "content": [
    {
      "serviceId": "000000000001",
      "serviceName": "기초연금",
      "summary": "서비스목적요약",
      "agency": "보건복지부",
      "supportType": "현금",
      "deadline": "상시 신청",
      "conditions": {
        "ageMin": 65,
        "ageMax": null,
        "genders": [],
        "households": [],
        "incomeLimited": true,
        "statuses": [],
        "householderRequired": false,
        "textCriteria": []
      },
      "match": "NEEDS_CHECK",
      "reasons": ["나이가 맞아요 (만 65세 이상)"],
      "missing": ["소득 기준"],
      "failed": []
    }
  ],
  "totalElements": 120,
  "totalPages": 6,
  "page": 0,
  "size": 20
}
```

### 상세

```
GET /api/benefits/{serviceId}?age=70&gender=FEMALE...
```

목록 항목의 필드에 아래를 더해 주세요.

`purpose`(서비스목적), `target`(지원대상), `criteria`(선정기준), `content`(지원내용), `applyMethod`(신청방법), `documents`(구비서류), `receptionAgency`(접수기관명), `contact`(문의처), `onlineUrl`(온라인신청사이트URL), `detailUrl`(상세조회URL)

## 3. conditions 만드는 법 (supportConditions → conditions)

| conditions | JA 코드 | 규칙 |
|---|---|---|
| ageMin / ageMax | JA0110 대상연령(시작) / JA0111 대상연령(종료) | 값이 없으면 null |
| genders | JA0101 남성, JA0102 여성 | Y인 것만. 둘 다 Y이거나 둘 다 비어 있으면 `[]` (제한 없음) |
| households | JA0411 다자녀가구 → `MULTI_CHILD`, JA0403 한부모·조손 → `SINGLE_PARENT`, JA0404 1인가구 → `SINGLE` | Y인 것만 |
| incomeLimited | JA0201~JA0205 중위소득 구간 | 일부만 Y면 true, 전부 Y거나 전부 비면 false |
| statuses | JA0328 장애인, JA0329 국가보훈대상자, JA0313~0316 농어업인, JA0326 근로자, JA0327 구직자 등 | Y인 것의 이름 (예: `"장애인"`) |
| householderRequired | 코드 없음 | 지원대상·선정기준 글에 "세대주"가 있으면 true |
| textCriteria | 코드 없음 | 선정기준 글에 "재산" 등이 있으면 넣어 주세요 (예: `"재산 기준"`) |

## 4. 판정 (match) — 3값

| 값 | 뜻 |
|---|---|
| `LIKELY` | 코드로 된 조건을 모두 충족 → "받을 가능성 높음" |
| `NEEDS_CHECK` | 사용자가 넣지 않은 조건이 있거나, 기준이 글로만 있음 → "확인 필요" |
| `NOT_ELIGIBLE` | 명백히 불일치 (예: 34세까지인데 70세) → "해당 없음" |

- 한 종류 안에서는 OR, 종류끼리는 AND, 비어 있으면 제한 없음.
- `match`, `reasons`, `missing`, `failed`는 **빼도 됩니다.** 빠져 있으면 프론트(`src/lib/benefitMatch.js`)가 `conditions`로 같은 규칙대로 판정합니다. 서버에서 판정하면 그 값을 우선 씁니다.
- 최종 대상 여부는 담당 기관이 정합니다. 앱은 후보를 추리고 정부24 신청 화면으로 이어 주는 역할입니다.
