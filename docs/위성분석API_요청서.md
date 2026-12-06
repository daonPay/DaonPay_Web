# 위성 산불 분석 · AI 피해 분석 API 요청서

- 받는 사람: 서지수 (백엔드), 박지은 (AI)
- 보내는 사람: 이예림 (프론트)
- 관련 화면: 관리자 → **AI 피해 분석** (`/admin/ai`, 브랜치 `feat/admin/#20`)
- 기준 서버: `DaonPay_Server` main `76a6b8f`

## 0. 지금 상태 (받은 답변 정리)

| 모델 | FastAPI(8000) | Spring(8080) | 프론트 |
|---|---|---|---|
| 피해 등급 판별 (XGBoost) | `/api/damage/analyze`, `/api/risk/analyze` | `POST /api/ai/damage/analyze`, `POST /api/ai/damage/risk/analyze` 있음 | **연결 완료** (AI 피해 분석 → 피해 등급 판별 탭) |
| 인공위성 산불 분석 (U-Net) | `/api/satellite/burn/analyze` 동작 확인 | **없음** | 화면 완성, '예시 결과'로 동작 |

프론트는 **Spring(8080)만** 불러요. 그 이유는 세 가지예요.
- 로그인 토큰 확인을 Spring이 해요. FastAPI를 직접 열면 누구나 모델을 부를 수 있어요.
- EC2에 열려 있는 주소와 프론트 설정(`VITE_API_PROXY`)은 8080 하나예요.
- 주소가 둘이면 CORS를 따로 맞춰야 해요.

그래서 FastAPI는 지금처럼 `127.0.0.1:8000`에서만 받게 두고(보안 그룹에 8000을 열지 않기), Spring이 넘겨주는 방식으로 부탁드려요.

---

## 1. [꼭] 위성 분석 Spring 프록시

### 1-1. `POST /api/ai/satellite/burn/analyze` (ADMIN만)

기존 `DisasterAiService`처럼 FastAPI `POST /api/satellite/burn/analyze`로 넘겨 주세요.

**요청 (둘 중 하나)**

```json
{ "sampleId": "uiseong-2025-03" }
```
```json
{ "region": "경상북도", "district": "의성군", "date": "2025-03-28" }
```

- 프론트는 32×32×5 밴드 숫자를 직접 만들 수 없어요. 그래서 **어떤 영상인지만** 보내고, 밴드 데이터는 서버에서 준비해 주세요.
- **`sampleId` (꼭):** 서버에 넣어 둔 시연용 영상 중 하나예요. 지금 테스트에 쓴 영상을 몇 개 넣어 두면 돼요. 12/11 최종 발표는 이걸로 해요.
- **`region` + `district` + `date` (있으면 좋음):** 서버가 Sentinel-2 영상(Copernicus 등)을 그 지역·날짜로 받아 와서 분석해요. 어렵다면 다음 단계로 미뤄도 돼요. 그때는 400과 함께 "아직 지원하지 않아요" 메시지를 주세요.
- `region`은 앱 전체와 같이 **시·도 정식 이름**(예: `경상북도`)이에요.
- **(테스트용, 선택):** `{ "bands": [[[...]]] }`처럼 밴드 배열을 그대로 받는 것도 열어 두면 박지은님이 확인할 때 편해요.

**응답 (바라는 모양)**

```json
{
  "place": "경북 의성군",
  "date": "2025-03-28",
  "source": "SAMPLE",
  "model": "unet-v1",
  "threshold": 0.5,
  "burnedPixels": 288,
  "totalPixels": 1024,
  "burnRatio": 0.281,
  "burnedAreaHa": 11.5,
  "severity": "MEDIUM",
  "mask": [[0.02, 0.10, "... 32개"], "... 32줄"]
}
```

| 필드 | 뜻 | 꼭 |
|---|---|---|
| `mask` | 32×32, 칸마다 불탄 확률(0~1) 또는 0/1 | **꼭** (화면에 지도처럼 그려요) |
| `burnRatio` | 불탄 칸 비율 (0~1) | 있으면 좋음 (없으면 프론트가 mask로 계산) |
| `burnedAreaHa` | 불탄 넓이(ha) | 있으면 좋음 (없으면 한 칸 20m×20m로 계산) |
| `severity` | `LOW` / `MEDIUM` / `HIGH` | 있으면 좋음 (없으면 비율로 정해요: 10% 미만 낮음, 30% 이상 심각) |
| `threshold` | 불탄 곳으로 보는 기준 | 선택 (기본 0.5) |

- 프론트는 `snake_case`(`burn_ratio`)와 `camelCase`(`burnRatio`)를 둘 다 읽어요. FastAPI 응답을 그대로 넘겨도 돼요.
- `mask` 대신 결과 그림을 줄 수도 있어요. 그때는 `maskPng`에 base64 PNG를 넣어 주세요. 그래도 `mask` 배열이 있으면 더 좋아요.

### 1-2. `GET /api/ai/satellite/samples` (ADMIN만)

시연용 영상 목록을 주세요. 관리자가 고르는 드롭다운에 써요.

```json
[
  { "sampleId": "uiseong-2025-03", "name": "의성 산불", "region": "경상북도", "district": "의성군", "date": "2025-03-28" },
  { "sampleId": "normal-forest", "name": "피해 없는 숲 (비교용)", "region": "강원특별자치도", "district": "평창군", "date": "2025-04-10" }
]
```

- 피해 없는 영상을 하나 같이 넣어 주면 비교해서 보여 주기 좋아요.

### 1-3. 보안 설정

- 지금 `/api/ai/**`는 `.anyRequest().authenticated()`만 걸려 있어서, 로그인한 일반 사용자도 부를 수 있어요.
- 위성 분석은 `SecurityConfig`에 `.requestMatchers("/api/ai/satellite/**").hasRole("ADMIN")`을 추가해 주세요.
- 피해 등급 판별도 관리자 화면에서만 쓰니까 `/api/ai/**` 전체를 ADMIN으로 묶어도 돼요. 나중에 사용자가 직접 피해 신고를 하게 되면 그때 풀어요.

---

## 2. [꼭] FastAPI가 꺼져 있을 때의 응답

- 지금은 `RestClient`가 실패하면 500이 나서, 프론트가 "서버 오류"인지 "AI 서버가 꺼짐"인지 구분하지 못해요.
- FastAPI에 연결하지 못하거나 시간이 넘으면 **503**과 `{ "code": "AI_001", "message": "AI 분석 서버에 연결할 수 없어요." }`를 주세요. 화면에서 "AI 서버가 꺼져 있어요"로 보여 줄게요.
- 타임아웃은 연결 3초, 응답 30초 정도를 부탁드려요. 위성 분석은 조금 걸릴 수 있어요.
- EC2에서는 `daonpay.ai.base-url`(환경 변수 `DAONPAY_AI_BASE_URL`)이 FastAPI 주소를 가리키는지 확인해 주세요.

---

## 3. [확인] 피해 등급 판별 (이미 연결됨)

프론트는 `POST /api/ai/damage/analyze`로 이렇게 보내요.

```json
{
  "disasterType": "FLOOD",
  "region": "대구광역시",
  "district": "달성군",
  "floodHeightCm": 80,
  "estimatedDamageAmount": 5000000,
  "householdSize": 1,
  "homeUninhabitable": true,
  "urgentEvacuation": false,
  "incomeEligible": false,
  "duplicateSupport": false,
  "reportText": "새벽에 물이 무릎까지 차서..."
}
```

- 사진을 넣으면 같은 값을 `multipart/form-data`로 `POST /api/ai/damage/risk/analyze`에 보내요. 사진은 `photos`로 최대 5장이에요.
- `floodHeightCm`은 홍수·침수, 집중호우일 때만 보내고, 나머지는 빈 값이에요.
- `estimatedDamageAmount`는 원 단위예요. 화면에서는 만원으로 받아서 ×10000 해요.

**확인 부탁드려요**

1. **`disasterType` 값:** 프론트는 앱 공통 코드(`FLOOD`, `TYPHOON`, `FIRE`, `EARTHQUAKE`, `HEAVY_SNOW`, `LANDSLIDE`, `HEAT_WAVE`, `ETC`)를 보내요. 모델이 학습한 값이 한글(`홍수`)이나 다른 코드라면 Spring에서 바꿔 주거나 알려 주세요.
2. **응답 모양:** 지금은 FastAPI 응답(JsonNode)을 그대로 넘기죠? 프론트는 아래 이름을 찾아서 크게 보여 주고, 나머지는 표로 그대로 보여 줘요. 실제 필드 이름을 알려 주시면 맞출게요.
   - 등급: `grade` / `damage_grade` / `level` / `risk_level` / `prediction`
   - 점수: `score` / `risk_score` / `probability` / `confidence`
   - 우선순위: `priority` / `support_priority`
   - 추천 금액: `recommended_amount` / `support_amount`
   - 판단 이유: `reasons` / `explanation` / `factors` / `top_features`
3. **사진 크기:** Spring 기본값은 파일 하나 1MB, 요청 전체 10MB예요. 휴대폰 사진은 그보다 커서 `spring.servlet.multipart.max-file-size=10MB`, `max-request-size=50MB` 정도로 늘려 주세요.

---

## 4. 프론트에서 이미 해 둔 것

- **관리자 메뉴 'AI 피해 분석':**
  - 피해 등급 판별 탭: 재난 종류, 지역, 물 높이, 피해 금액, 가족 수, 상황 체크, 신고 글, 사진 → 결과(등급·점수·우선순위·추천 금액·이유)
  - 위성 산불 분석 탭: 시연용 영상 고르기 / 지역·날짜로 찾기 → 결과(피해 정도·불탄 비율·넓이 + 32×32 지도)
- **서버가 아직 없을 때 (404·5xx):** "서버 준비 중" 안내와 **예시 결과 보기**가 나와요. 시연할 때도 흐름을 보여 줄 수 있어요.
- **사진 업로드:** `FormData`도 보낼 수 있게 HTTP 클라이언트를 고쳤어요. 브라우저가 multipart 경계를 직접 붙여요.

## 5. 다음에 이어서 할 것 (제안)

- 위성 분석에서 '심각'이 나온 지역은 **자동 운영의 재난 감지**와 이어서, 그 지역 사용처·대피소 안내와 지원금 프로그램 제안을 자동으로 만들어요. `docs/자동운영API_요청서.md`의 DISASTERS 작업과 같은 흐름이에요.
- 피해 등급 결과를 **지원금 지급** 화면의 추천 금액으로 바로 넘겨요.
