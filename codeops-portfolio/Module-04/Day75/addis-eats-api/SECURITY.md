# Security log

Entries are dated and appended, never overwritten. Each failure gets four facts on one line: what failed, why, the fix, the commit.

## 2026-12-17 (Day 73, first entry)

Run on a fresh server: `./scripts/attack.sh` (13 attacks).

| # | Attack | Result | Note |
|---|---|---|---|
| 1 | Enumerate orders 1..60 as a stranger | | |
| 2 | `roles` in a registration body | | |
| 3 | No token on `/orders` | | |
| 4 | Garbage token | | |
| 5 | Customer creates a restaurant | | |
| 6 | Customer changes an order's status | | |
| 7 | Client-sent `totalSantim` | | |
| 8 | `/docs` in production | | Swagger was mounted in every environment; now skipped when `NODE_ENV=production` (fill in the commit) |
| 9 | 3 MB upload | | |
| 10 | Text file named `.png` | | |
| 11 | Stranger edits a dish | | 403, not 404: dishes are public (D2) |
| 12 | Mass assignment on `PATCH /dishes/:id` | | |
| 13 | Menu enumeration 1..200 | | |

Fill each Result with `pass` or `FAIL` from the script output, and fix every FAIL before pushing.