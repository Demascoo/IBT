#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"
TMP=$(mktemp -d)

register almaz@test.com   # victim, id 1 (owns the seed orders)
register bob@test.com     # the attacker, a plain customer
register staff@test.com
login bob bob@test.com
login staff staff@test.com
T[junk]="invalid.token.here"

verdict() { # n label bad
  if [ "$3" -eq 0 ]; then echo "ok   $1 $2"; else echo "FAIL $1 $2 ($3 bad)"; FAIL=$((FAIL+1)); fi
}

# 1 Enumerate orders: a stranger gets 404 for every id, never 200 or 500
bad=0
for i in $(seq 1 60); do [ "$(code bob GET /orders/$i)" = 404 ] || bad=$((bad+1)); done
verdict 1 "enumerate orders 1..60 as a stranger" $bad

# 2 Role in the registration body
check "2 roles in a registration body" none POST /auth/register 400 \
  '{"email":"evil@test.com","password":"password123","roles":["staff"]}'
# 3 No token
check "3 no token" none GET /orders 401
# 4 Garbage token
check "4 garbage token" junk GET /orders 401
# 5 Customer creates a restaurant
check "5 customer creates a restaurant" bob POST /restaurants 403 '{"name":"x"}'
# 6 Customer moves an order's status
check "6 customer changes status" bob PATCH /orders/1/status 403 '{"status":"PREPARING"}'

# 7 Client-sent total is ignored
total=$(curl -s -X POST "$BASE/orders" -H "Authorization: Bearer ${T[bob]}" \
  -H 'Content-Type: application/json' \
  -d '{"customer":"Bob","area":"Bole","totalSantim":1,"lines":[{"dishId":1,"quantity":1}]}' | jf .totalSantim)
[ "$total" = "32000" ]; verdict 7 "client total of 1 ignored (got $total)" $?

# 8 Swagger in production (run the server with NODE_ENV=production, then APP_ENV=production)
if [ "$APP_ENV" = "production" ]; then
  [ "$(curl -s -o /dev/null -w '%{http_code}' "${BASE%/api/v1}/docs")" = 404 ]
  verdict 8 "/docs hidden in production" $?
else
  echo "skip 8 /docs in production (start with NODE_ENV=production and run APP_ENV=production ./scripts/attack.sh)"
fi

# 9 Oversized upload
head -c 3000000 /dev/zero > "$TMP/big.png"
c=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/restaurants/1/image" \
  -H "Authorization: Bearer ${T[staff]}" -F "file=@$TMP/big.png;type=image/png")
[ "$c" = 413 ]; verdict 9 "3 MB upload refused (got $c)" $?

# 10 Fake image
echo "not an image" > "$TMP/fake.png"
c=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/restaurants/1/image" \
  -H "Authorization: Bearer ${T[staff]}" -F "file=@$TMP/fake.png;type=image/png")
[ "$c" = 422 ]; verdict 10 "text file named .png refused (got $c)" $?

# 11 A customer edits a dish (the slide expects 404; dishes are public, so 403 per D2)
check "11 stranger edits a dish" bob PATCH /dishes/9 403 '{"priceSantim":1}'
# 12 Mass assignment: restaurantId is not in UpdateDishDto
check "12 mass assignment on PATCH /dishes" staff PATCH /dishes/3 400 '{"restaurantId":9}'

# 13 Menu enumeration: no 5xx anywhere
bad=0
for i in $(seq 1 200); do
  c=$(code none GET /restaurants/$i/dishes)
  case $c in 5*) bad=$((bad+1));; esac
done
verdict 13 "menu ids 1..200 produce no 5xx" $bad

rm -rf "$TMP"
finish