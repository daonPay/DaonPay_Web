#!/bin/bash
# 다온페이 시연용 데이터 넣기
# - 관리자 계정(admin1@test.com)으로 로그인해서
#   ① 사용처·약국·대피소 10곳을 등록하고
#   ② 내 계정과 test 계정에 지원금을 지급해요.
# 사용법: 백엔드 서버를 켠 상태에서  bash scripts/seed-demo.sh
# 이름·주소는 시연용으로 지어낸 가짜 데이터예요.

API="${API:-http://localhost:8080/api}"
SEED_PW="${SEED_PW:?SEED_PW에 서버 실행 때 넣은 APP_SEED_ACCOUNTS_PASSWORD를 넣어 주세요}"
AMOUNT="${AMOUNT:-1000000}"               # 지급할 지원금 (원)

token_of() { sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p'; }
id_of() { sed -n 's/.*"userId":\([0-9]*\).*/\1/p'; }

login() { # $1=아이디 $2=비밀번호
  curl -s -X POST "$API/users/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}"
}

echo "▶ 서버 확인 ($API)"
if ! curl -s -o /dev/null "$API/users/login"; then
  echo "  서버에 연결할 수 없어요. 백엔드 서버를 먼저 켜 주세요."; exit 1
fi

echo "▶ 관리자 로그인"
ADMIN=$(login admin1@test.com "$SEED_PW")
TOKEN=$(echo "$ADMIN" | token_of)
if [ -z "$TOKEN" ]; then
  echo "  관리자 로그인 실패: $ADMIN"
  echo "  서버를 APP_SEED_ACCOUNTS_ADMIN=true 로 켰는지, 비밀번호(SEED_PW)가 맞는지 확인해 주세요."; exit 1
fi
AUTH="Authorization: Bearer $TOKEN"

add_place() { # 이름 종류 시도 시군구 주소 상품들(JSON 배열)
  RES=$(curl -s -w '|%{http_code}' -X POST "$API/places" -H "$AUTH" -H 'Content-Type: application/json' \
    -d "{\"placeName\":\"$1\",\"category\":\"$2\",\"sido\":\"$3\",\"sigungu\":\"$4\",\"address\":\"$5\",\"productNames\":$6}")
  CODE=${RES##*|}
  if [ "$CODE" = "201" ]; then echo "  + $1 ($2)"; else echo "  ! $1 실패 ($CODE): ${RES%|*}"; fi
}

echo "▶ 사용처 · 약국 · 대피소 등록"
add_place "새싹마트 구지점"        MERCHANT "대구광역시" "달성군" "구지면 창리로 101" '["생수","라면","쌀","통조림"]'
add_place "다온 편의점 테크노폴리스점" MERCHANT "대구광역시" "달성군" "유가읍 테크노대로 12" '["생수","도시락","물티슈"]'
add_place "한빛 생활용품"          MERCHANT "대구광역시" "달성군" "현풍읍 테크노중앙대로 55" '["담요","손전등","건전지"]'
add_place "새싹 반찬가게"          MERCHANT "대구광역시" "중구" "동성로 41" '["반찬","김치"]'
add_place "다온약국"              PHARMACY "대구광역시" "달성군" "구지면 국가산단대로 30" '["감기약","밴드","소독약"]'
add_place "하나로 약국"           PHARMACY "대구광역시" "중구" "중앙대로 410" '["해열제","파스"]'
add_place "구지초등학교 체육관"     SHELTER  "대구광역시" "달성군" "구지면 구지중앙로 8" '[]'
add_place "달성군 실내체육관"       SHELTER  "대구광역시" "달성군" "현풍읍 현풍중앙로 20" '[]'
add_place "중구 주민센터 대피소"     SHELTER  "대구광역시" "중구" "국채보상로 102" '[]'
add_place "다온 세탁소"            ETC      "대구광역시" "달성군" "유가읍 테크노상업로 7" '["이불 세탁"]'

grant() { # $1=userId $2=이름
  RES=$(curl -s -w '|%{http_code}' -X POST "$API/support-funds/$1/grants" -H "$AUTH" -H 'Content-Type: application/json' -d "{\"amount\":$AMOUNT}")
  CODE=${RES##*|}
  if [ "$CODE" = "201" ]; then echo "  + $2 에게 ${AMOUNT}원 지급"; else echo "  ! $2 지급 실패 ($CODE): ${RES%|*}"; fi
}

echo "▶ 지원금 지급"
TEST_ID=$(login test "$SEED_PW" | id_of)
[ -n "$TEST_ID" ] && grant "$TEST_ID" "test 계정"

echo
read -p "  내 계정에도 지급할까요? 이메일을 적어 주세요 (건너뛰려면 엔터): " MY_EMAIL
if [ -n "$MY_EMAIL" ]; then
  read -s -p "  비밀번호 (입력해도 화면에 안 보여요): " MY_PW; echo
  MY_ID=$(login "$MY_EMAIL" "$MY_PW" | id_of)
  if [ -n "$MY_ID" ]; then grant "$MY_ID" "$MY_EMAIL"; else echo "  ! 로그인 실패: 이메일이나 비밀번호를 확인해 주세요."; fi
fi

echo
echo "끝! 브라우저를 새로고침해 보세요."
