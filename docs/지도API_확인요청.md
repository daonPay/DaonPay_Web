# 지도 API 확인 요청

> 작성: 프론트엔드 · 2026-11-30 · 서버 main `f021dc2` 기준

스웨거(`daonPaySwagger.yaml`)에 지도 API 두 개가 추가됐는데, **서버 코드에는 아직 구현이 없습니다.**

| API | 스웨거 | 서버 코드 |
|---|---|---|
| `GET /api/map/places/search` (내 위치 근처, 거리순) | 있음 | 없음 |
| `POST /api/admin/map/places/import` (지도 장소 등록) | 있음 | 없음 |

## 프론트 상태

- 사용처·대피소 화면에 **실제 지도(오픈스트리트맵)** 와 **가까운 순 목록**을 붙였습니다.
- 스웨거 모양 그대로 `GET /api/map/places/search?latitude=&longitude=&radiusMeters=10000&category=` 를 먼저 부릅니다.
  - 응답: `[{ placeId, name, category, address, latitude, longitude, distanceMeters, source, available }]`
- 이 API가 없으면(404·500) 임시로 `GET /api/places` 목록의 **주소를 좌표로 바꿔서**(오픈스트리트맵 주소 검색) 핀을 찍고, 화면에서 거리를 계산합니다. 주소가 부정확하면 동네 중심으로 '대략' 표시됩니다.
- 서버에 API가 생기면 **프론트 수정 없이** 서버 결과로 바뀝니다.

## 서버에 필요한 것

1. `Place`에 `latitude`, `longitude` 칸 추가 (등록·수정 요청과 `PlaceResponse`에도)
2. `GET /api/map/places/search` 구현 (거리 계산은 MySQL `ST_Distance_Sphere` 또는 하버사인 공식)
3. 로그인 없이도 쓸 수 있게 할지 결정 (대피소는 재난 상황에서 로그인 없이 보는 게 좋아 보여요)
