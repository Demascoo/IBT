# Known Gaps

Each entry has a kind and a reason. Last reviewed 2026-12-17.

1. **No database** (scoped out). In-memory repositories behind interfaces; data is lost on restart. PostgreSQL arrives in Module 5.
2. **Refresh-token revocation is per user, not per device** (known limitation). One stored hash per user, so logging out on one device logs out all.
3. **No payments** (scoped out). TeleBirr is a module of its own; orders end at DELIVERED with no payment record.
4. **Rate-limit counters live in memory** (known limitation). Three instances give three times the limit; Redis is not wired into the throttler.
5. **Couriers have no job board** (found today, unfixed). A courier can read and deliver only orders they collected, and collects one by id; there is no list of unclaimed PREPARING orders. A safe list needs a projection that hides customer name and phone.
6. **`watchOrder` is unauthenticated** (found today, unfixed). Any socket can join `order:{id}` and see status changes for any id. The restaurant room is authenticated; fixing this one means verifying the token and the order's owner on connect.
7. **Dish availability does not exist** (deferred). `Dish` has no `available` field, so nothing is pushed about it. Adding it needs a repository and DTO change.
8. **`/restaurants` returns a bare array** (deferred). A paged version needs a query DTO that includes `isOpen`, because `forbidNonWhitelisted` rejects unknown query keys.
9. **Local file storage, console mailer, FakeAiService** (scoped out). S3, SMTP and a real model arrive in Module 7.
10. **Staff, courier and restaurant accounts come from environment variables** (development only). Production needs a seed script or an admin route.