#!/usr/bin/env bash
# Shared helpers. Needs: curl, node. Start the server fresh before each script:
# users and rate-limit counters live in memory.
BASE=${BASE:-http://localhost:3000/api/v1}
PW=password123
FAIL=0
declare -A T=([none]="")

jf() { node -pe "JSON.parse(require('fs').readFileSync(0,'utf8'))$1"; }

register() {
  curl -s -o /dev/null -X POST "$BASE/auth/register" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"$PW\"}"
}

login() { # role email
  T[$1]=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$2\",\"password\":\"$PW\"}" | jf .accessToken)
  [ -z "${T[$1]}" ] || [ "${T[$1]}" = "undefined" ] && echo "WARN: login failed for $2"
}

code() { # role method path [json]
  local role=$1 method=$2 path=$3 body=${4:-}
  local args=(-s -o /dev/null -w '%{http_code}' -X "$method" "$BASE$path")
  [ -n "${T[$role]}" ] && args+=(-H "Authorization: Bearer ${T[$role]}")
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' -d "$body")
  curl "${args[@]}"
}

check() { # label role method path expected [json]
  local got; got=$(code "$2" "$3" "$4" "${6:-}")
  if [ "$got" = "$5" ]; then
    echo "ok   $1 [$2] $3 $4 -> $got"
  else
    echo "FAIL $1 [$2] $3 $4 -> $got, expected $5"; FAIL=$((FAIL+1))
  fi
}

mk_order() { # dishId [role] -> prints the new order id
  curl -s -X POST "$BASE/orders" -H "Authorization: Bearer ${T[${2:-customer}]}" \
    -H 'Content-Type: application/json' \
    -d "{\"customer\":\"Almaz\",\"area\":\"Bole\",\"totalSantim\":32000,\"lines\":[{\"dishId\":$1,\"quantity\":1}]}" | jf .id
}

finish() { echo; echo "$FAIL FAIL"; [ "$FAIL" -eq 0 ]; exit $?; }