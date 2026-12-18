#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

# almaz registers first so she gets id 1, which owns the seed orders.
for e in almaz@test.com bob@test.com courier@test.com owner@test.com staff@test.com; do register "$e"; done
login customer almaz@test.com
login bob bob@test.com
login courier courier@test.com
login restaurant owner@test.com   # restaurant 1
login staff staff@test.com

row() { # label method path body e_customer e_courier e_restaurant e_staff e_none
  local label=$1 method=$2 path=$3 body=$4; shift 4
  local exp=("$@") roles=(customer courier restaurant staff none) i=0 r p
  for r in "${roles[@]}"; do
    p=$path
    [[ $p == *@ID@* ]] && p=${p//@ID@/$(mk_order 1)}   # fresh order per caller
    check "$label" "$r" "$method" "$p" "${exp[$i]}" "$body"
    i=$((i+1))
  done
}

ORDER='{"customer":"Almaz","area":"Bole","totalSantim":32000,"lines":[{"dishId":1,"quantity":1}]}'

#   label                        method path                 body                       cust cour rest staff none
row "list restaurants"           GET    /restaurants         ""                         200  200  200  200  200
row "restaurant menu"            GET    /restaurants/1/dishes ""                        200  200  200  200  200
row "upload image"               POST   /restaurants/1/image ""                         403  403  403  422  401
row "edit dish (restaurant 1)"   PATCH  /dishes/1            '{"name":"Doro Wat"}'      403  403  200  200  401
row "place order"                POST   /orders              "$ORDER"                   201  403  403  403  401
row "read order"                 GET    /orders/@ID@         ""                         200  404  200  200  401
row "cancel order"               DELETE /orders/@ID@         ""                         204  404  403  204  401
row "move order status"          PATCH  /orders/@ID@/status  '{"status":"CANCELLED"}'   403  403  200  200  401

echo "-- own-only cells"
check "restaurant edits another restaurant's dish" restaurant PATCH /dishes/3 403 '{"name":"Shiro"}'
A=$(mk_order 1)
check "stranger customer reads order"   bob PATCH /orders/$A/status 403 '{"status":"CANCELLED"}'
check "stranger customer reads order"   bob GET    /orders/$A 404
check "stranger customer deletes order" bob DELETE /orders/$A 404
B=$(mk_order 3)   # a restaurant 2 order
check "restaurant 1 moves restaurant 2's order" restaurant PATCH /orders/$B/status 404 '{"status":"CANCELLED"}'

echo "-- courier flow"
C=$(mk_order 1)
check "courier cannot collect a PENDING order" courier PATCH /orders/$C/status 409 '{"status":"ON_THE_WAY"}'
check "restaurant accepts"                     restaurant PATCH /orders/$C/status 200 '{"status":"PREPARING"}'
check "restaurant cannot collect"              restaurant PATCH /orders/$C/status 403 '{"status":"ON_THE_WAY"}'
check "courier collects (becomes assigned)"    courier PATCH /orders/$C/status 200 '{"status":"ON_THE_WAY"}'
check "assigned courier reads the order"       courier GET /orders/$C 200
check "assigned courier delivers"              courier PATCH /orders/$C/status 200 '{"status":"DELIVERED"}'
check "delivered is terminal, even for staff"  staff PATCH /orders/$C/status 409 '{"status":"CANCELLED"}'

echo "-- logout (last: it only clears the refresh hash)"
row "logout" POST /auth/logout "" 204 204 204 204 401

finish