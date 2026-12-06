# 내 회원 정보 API 요청서

프론트엔드 이예림 → 백엔드 서지수

회원가입 때 나이, 사는 곳(시·도, 시·군·구), 소득 구간을 받아서 서버에 잘 저장되고 있어요. 위성 재난 알림과 지역 지급도 이 `region`과 `district`로 대상을 정하고 있어요.
그런데 이 값을 **다시 읽거나 바꾸는 API가 없어서** 아래 문제가 있어요.

1. 다른 휴대폰에서 로그인하면 앱이 내 나이·사는 곳·소득 구간을 몰라요. 지원금 추천과 '사는 곳 기준 대피소'가 비어요.
2. `district`를 저장하기 전에 가입한 회원은 `district`가 비어 있어요. 그래서 재난 알림과 지역 지급 대상에서 빠지는데, 고칠 방법이 없어요.
3. 이사하면 사는 곳을 바꿀 수 없어요.

API 2개만 있으면 돼요. 로그인한 회원 본인만 쓰고, `/api/users/me` 경로예요.

---

## 1. 내 정보 보기

```
GET /api/users/me
→ 200
{
  "userId": 7,
  "email": "yerim@example.com",
  "name": "이예림",
  "role": "VULNERABLE",
  "age": 72,
  "region": "경상북도",
  "district": "의성군",
  "incomeBracket": "LOW",
  "monthlyIncome": 1500000,
  "householdSize": 1,
  "gender": null,
  "householdHead": null,
  "childrenCount": null
}
```

- 비밀번호는 빼 주세요.
- 프론트는 로그인 직후 이 값을 불러 지원금 추천과 지도 기준 위치에 써요. 404가 나면 지금처럼 그냥 넘어가요.

## 1-1. 한 달 소득 저장 (회원가입·내 정보 공통)

회원가입에서 소득 구간을 고르는 대신 **집 전체의 한 달 소득**(만 원 단위)과 **가구원 수**를 입력받게 바꿨어요.

- 앱이 2026년 기준 중위소득과 비교해 `incomeBracket`을 정해서 지금처럼 같이 보내요. 서버는 고칠 것이 없어요.
  - 50% 이하 `LOW`
  - 75% 이하 `LOWER_MIDDLE`
  - 100% 이하 `MIDDLE`
  - 150% 이하 `UPPER_MIDDLE`
  - 그 위 `HIGH`
- 가입 요청에 아래 두 칸이 더 와요. 지금은 서버가 무시하고, 문제는 없어요.
  - `monthlyIncome`: Long, 원 단위
  - `householdSize`: 1~7
- 저장해 두면 다른 기기에서 로그인해도 정확한 소득으로 지원금을 맞춰 볼 수 있어요.
  - `User`에 두 칸(null 가능)을 추가해 주세요.
  - `SignupRequest`, `GET/PATCH /api/users/me`에도 넣어 주세요.

## 2. 내 정보 바꾸기

```
PATCH /api/users/me
{ "age": 73, "region": "경상북도", "district": "안동시", "incomeBracket": "LOWER_MIDDLE", "monthlyIncome": 2500000, "householdSize": 2 }
→ 200 (1과 같은 모양)
```

- 보낸 칸만 바꿔 주세요. 빈 문자열이나 `null`은 바꾸지 않아요.
- 검사는 회원가입과 같아요.
  - `age`: 0~130
  - `region`, `district`: 50자 이하
  - `incomeBracket`: enum
- `region`을 바꾸면 `district`도 같이 와요. 프론트에서 시·도와 시·군·구를 한 번에 골라 보내요.
- 바꾼 뒤에는 `findAllByRegionAndDistrict`가 새 값으로 찾으니, **재난 알림과 지역 지급 대상이 저절로 바뀌어요.** 따로 할 일은 없어요.

---

## 프론트에서 이미 해 둔 것 (참고)

- `내 정보 → 바꾸기`(`/my/profile`) 화면이 있어요. 저장하면 `PATCH /api/users/me`를 불러요.
  - API가 없으면(404) 이 휴대폰에만 저장한다고 안내해요.
- 로그인하면 `GET /api/users/me`를 불러 값을 채워요.
- 홈 맨 위에는 사는 시·군·구로 온 재난 알림(`DISASTER_ALERT`)과 지원금 입금 알림(`GRANT_RECEIVED`)을 크게 보여 줘요.
  - '가까운 대피소'를 누르면 사는 시·군·구 기준으로 대피소를 보여 줘요.
