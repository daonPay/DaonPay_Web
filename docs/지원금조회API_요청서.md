# 지원사업 API 반영 결과와 추가 요청 (프론트 → 백엔드)

서버 main `76a6b8f`(#37, `feat(support-program)`)의 지원사업 조회·추천 API와 회원가입 변경을 프론트에 반영했습니다.
아래 1은 이미 반영한 것, 2는 시연(12/6 main 머지) 전에 꼭 필요한 것, 3은 남은 기간에 하면 좋은 것입니다.

## 1. 프론트에 반영한 것

| 서버 API | 프론트 화면 | 쓰는 방법 |
|---|---|---|
| `POST /api/users/signup` (+ `age`, `region`, `incomeBracket` 필수) | 회원가입 | 나이(숫자), 사는 곳(시·도 선택), 소득 구간(5개 중 선택)을 함께 보냄. 관리자 '시연 준비'의 체험 회원도 같이 보냄 |
| `GET /api/support-programs?region=` | 받을 수 있는 지원금 (`/welfare`) | 사는 곳으로 거른 목록(전국 `ALL` 포함)을 받고, 나이·소득 구간 등은 앱이 3단계(받을 가능성 높음 / 확인 필요 / 해당 없음)로 판정 |
| `GET /api/support-programs/recommendations/me` | 같은 화면 | 서버가 고른 사업에 **회원 맞춤** 표시 |
| `GET /api/support-programs/{id}` | 지원금 자세히 | 설명, 판정 이유(나이·지역·소득), 대상 조건 |

- 앱 판정 규칙은 서버 `SupportProgram.eligible()`과 같아요.
  - 나이: `minAge ≤ 나이 ≤ maxAge`
  - 지역: `region == 'ALL'`이거나 내 지역과 같음
  - 소득: 내 구간 `≤ maxIncomeBracket`
- 그래서 로그인한 사용자의 "받을 가능성 높음"과 서버 추천이 같은 결과를 내요.
- 앱은 `minAge 0`, `maxAge 120 이상`, `maxIncomeBracket HIGH`를 "제한 없음"으로 봐요.
- 화면에 쓰는 소득 구간 이름은 `LOW` 낮은 편, `LOWER_MIDDLE` 조금 낮은 편, `MIDDLE` 보통, `UPPER_MIDDLE` 조금 높은 편, `HIGH` 높은 편이에요.

## 2. 시연 전에 꼭 필요한 것

### 2-1. 지역 값 형식 맞추기 (중요)

- `SupportProgram.eligible()`과 `search()`는 지역을 **글자 그대로 비교**해요 (`region.equals(userRegion)`).
- 프론트는 사용처(`places.sido`)와 같은 **시·도 정식 이름**을 보내요. 예: `서울특별시`, `대구광역시`, `강원특별자치도`, `전북특별자치도`.
- 사업 데이터를 `서울`처럼 짧게 넣으면 맞춤 추천이 0개가 돼요. 아래 중 하나로 맞춰 주세요.
  - 사업 데이터의 `region`도 시·도 정식 이름 17개 중 하나 또는 `ALL`로 넣기 **(추천)**
  - 또는 서버에서 비교 전에 앞 두 글자 기준으로 정규화하기
- `region`이 들어오는 곳(가입, 검색)에서 위 17개와 `ALL`만 받도록 검증해 주세요.

### 2-2. 사업을 넣는 방법

- 지금은 조회 API만 있어서, 관리자가 사업을 넣을 방법이 없어요.
- 시연하려면 데이터가 필요하니, 둘 중 하나를 부탁드려요.
  - **시연용 시드 데이터:** 로컬 프로필에서만 넣어요. 어르신 대상, 대구 대상, 전국 대상, 청년 대상(해당 없음 확인용) 등 5~10개면 돼요.
  - **관리자 API:** `POST /api/admin/support-programs`, `PATCH /api/admin/support-programs/{id}`, `PATCH /api/admin/support-programs/{id}/active`
- 장기적으로는 `docs/자동운영API_요청서.md`의 `PROGRAMS` 작업으로 공공서비스(혜택) API에서 자동으로 채우는 게 멘토링 방향("관리자가 지속적으로 개입하지 않아도")과 맞아요.

### 2-3. 로그인 없이 목록 보기

- 멘토링에서 "가입 없이 둘러보기"를 하기로 했는데, 지금은 `anyRequest().authenticated()`라 로그인해야 목록을 볼 수 있어요.
- `GET /api/support-programs`와 `GET /api/support-programs/{id}`를 `permitAll`로 열어 주세요. 추천(`/recommendations/me`)은 지금처럼 로그인 필요로 두면 돼요.
- 프론트는 지금 로그인 안 한 사용자에게 "로그인해야 볼 수 있어요"를 보여 줘요.

### 2-4. 예전 회원 처리

- 이번 변경 전에 가입한 회원(EC2의 `admin@daonpay.com` 등)은 나이·지역·소득이 비어 있어요. 그래서 추천이 빈 목록이 돼요. 서비스 코드에서 null을 막아 둔 건 좋아요.
- 아래 두 API가 있으면, 예전 회원도 "내 정보"에서 채울 수 있고 화면에 "정보를 넣으면 추천해 드려요"를 띄울 수 있어요.
  - `GET /api/users/me` → `{ userId, email, name, role, age, region, incomeBracket }`
  - `PATCH /api/users/me/profile` → `{ age?, region?, incomeBracket? }`
- 로그인 응답(`LoginResponse`)에 `age`, `region`, `incomeBracket`를 넣어 주셔도 돼요. 프론트가 저장해서 씁니다.

### 2-5. 검증

- 사업 데이터: `minAge ≤ maxAge`, `name`과 `region`은 필수예요.
- 목록 응답은 지금처럼 배열이어도 되고, 페이지(`content`)여도 프론트가 둘 다 읽어요.

## 3. 남은 기간에 하면 좋은 것 (노션 12/4 목표: 상세 조건 검색)

### 3-1. 조건 더 넣기 (성별·세대주·자녀)

화면에는 이미 "조건 더 넣기(성별·세대주·자녀·혼자 사는지)"가 있어요. 사업 데이터에 아래 조건을 넣어 주면 앱이 바로 판정에 써요. 모두 선택값이에요.

```json
"conditions": {
  "genders": ["FEMALE"],
  "households": ["MULTI_CHILD", "SINGLE_PARENT", "SINGLE"],
  "householderRequired": true,
  "statuses": ["장애인"],
  "textCriteria": ["재산 기준"]
}
```

공공서비스(혜택) API의 지원조건 코드와는 이렇게 맞춰요.

| conditions | 지원조건 코드 |
|---|---|
| `genders` | JA0101 남성, JA0102 여성 |
| `households` | JA0411 다자녀, JA0403 한부모·조손, JA0404 1인가구 |
| `statuses` | JA0328 장애인, JA0329 국가보훈 등 |
| `householderRequired` | 코드 없음. 선정기준 글에 "세대주"가 있으면 true |

### 3-2. 상세 화면 항목

아래 항목을 응답에 더해 주면 상세 화면에 자동으로 나와요. 모두 선택값이에요.

| 필드 | 뜻 |
|---|---|
| `target` | 지원 대상 |
| `content` | 지원 내용 |
| `criteria` | 선정 기준 |
| `applyMethod` | 신청 방법 |
| `deadline` | 신청 기한 |
| `documents` | 필요한 서류 |
| `receptionAgency` | 접수 기관 |
| `contact` | 문의처 (전화번호가 있으면 전화 버튼이 생겨요) |
| `agency` | 소관 기관 |
| `supportType` | 현금 / 서비스 등 |
| `onlineUrl` | 정부24 신청 링크 ("정부24에서 신청하기" 버튼이 생겨요) |

## 4. 테스트할 때

프론트 `refactor/state/#14` 이후 브랜치에서 `npm run dev`로 아래를 확인해요.

1. 회원가입에서 나이 72, 대구광역시, 조금 낮은 편을 넣고 가입해요.
2. 홈의 "받을 수 있는 지원금"을 열면 조건이 미리 채워져 있어요.
3. 서버 추천에 들어 있는 사업에 "회원 맞춤"이 보이는지 확인해요.
