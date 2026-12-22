# Addis Eats - Design

## 1. Purpose and Scope

Addis Eats is a food delivery API for Addis Ababa built with NestJS, TypeScript, Redis, and BullMQ. It manages restaurants, dishes, orders, and customer support messages across four delivery areas (Bole, Kazanchis, Piassa, Megenagna). It enforces role-based access control, validates input at the edge, stores money as integer santim, and delivers real-time order updates over WebSockets.

**Out of scope for this module:**

- Payments integration (TeleBirr is not wired; left as a future module).
- Database persistence (in-memory repositories behind interfaces; PostgreSQL arrives in Module 5).
- S3 file storage (local disk only; Module 7).
- Real SMTP email (console mailer only; Module 7).
- Real AI model calls (FakeAiService only).
- Production staff provisioning (a seed script or admin route; in development, emails listed in `STAFF_EMAILS` become staff).
- Refresh-token endpoint (refresh tokens are issued but nothing verifies them yet).
- `DELETE /users/:id` (customer deletion is not implemented).

## 2. Data Model

### Entity-Relationship Diagram

```text
User 1 ────< Order (customerId)
User 1 ────< Order (courierId) [optional]
User 1 ──── 1 Restaurant (account owner)
Restaurant 1 ────< Dish
Restaurant 1 ────< Order
Order 1 ────< OrderLine >──── 1 Dish
User 1 ────< SupportMessage
```

### Roles

`Role = 'customer' | 'courier' | 'restaurant' | 'staff'`. A request body can never choose its own role. `AuthService.accountFor` assigns roles from `STAFF_EMAILS`, `COURIER_EMAILS` and `RESTAURANT_USERS` (`email:restaurantId`), all development-only. Everyone else is a customer. Roles and `restaurantId` are embedded in the access token.

### Invariants and Enforcement

| Invariant | Enforced in |
|---|---|
| An order has at least one line | DTO: `@ArrayNotEmpty` |
| Every quantity is 1 to 20 | DTO: `@Min(1)`, `@Max(20)` |
| `totalSantim` is computed from the lines | `OrdersService.create` (the client value is ignored) |
| An order line captures its price | `OrdersService.create` |
| An order contains dishes from one restaurant | `OrdersService.create` |
| Status moves only along the transition table | `TRANSITIONS`, `OrdersService.updateStatus` |
| Each transition belongs to one role; staff use the table too | `OrdersService.updateStatus` |
| A restaurant acts only on its own orders | `OrdersService.updateStatus` |
| A courier delivers only an order they collected | `OrdersService.updateStatus` (`courierId`) |
| A dish is edited only by staff or its own restaurant | `DishPolicy` |
| Orders are read by the customer, their restaurant, the assigned courier or staff; deleted by the customer or staff | `OrderOwnershipGuard` |
| Email is unique | `AuthService.register` |
| A request body cannot choose a role | `AuthService.accountFor` |
| Required secrets exist at boot | `app.config.ts` (`getOrThrow`) |

### Status Machine

| From | To | Role |
|---|---|---|
| PENDING | PREPARING | restaurant (own) |
| PENDING | CANCELLED | customer or restaurant (own) |
| PREPARING | ON_THE_WAY | courier (becomes the order's courier) |
| PREPARING | CANCELLED | restaurant (own) |
| ON_THE_WAY | DELIVERED | the assigned courier |
| DELIVERED, CANCELLED | none (terminal) | none |

Five transitions plus two terminal states. Staff may perform any transition in the table and none outside it.

| Route | Method | Auth | Success | Refuses with |
|---|---|---|---|---|
| `/auth/register` | POST | Public | 201 `{id, email}` | 400, 409, 429 |
| `/auth/login` | POST | Public | 200 TokenPair | 401, 429 |
| `/auth/refresh` | POST | Public | 200 TokenPair | 401, 429 |
| `/auth/logout` | POST | any signed-in user | 204 | 401 |
| `/restaurants` | GET | Public | 200 list | none |
| `/restaurants/:id` | GET | Public | 200 | 404 |
| `/restaurants/:id/dishes` | GET | Public | 200 `Page<Dish>` | 400, 404 |
| `/restaurants` | POST | staff | 201 | 400, 401, 403 |
| `/restaurants/:id/image` | POST | staff | 201 | 401, 403, 413, 422 |
| `/dishes` | GET | Public | 200 `Page<Dish>` | 400 |
| `/dishes/:id` | GET | Public | 200 | 404 |
| `/dishes` | POST | restaurant (own), staff | 201 | 400, 401, 403, 404 |
| `/dishes/:id` | PATCH | restaurant (own), staff | 200 | 400, 401, 403, 404 |
| `/orders` | POST | customer | 201 | 400, 401, 403, 404 |
| `/orders` | GET | signed-in; scoped by role | 200 `Page<Order>` | 400, 401 |
| `/orders/:id` | GET | customer (own), restaurant (own), courier (assigned), staff | 200 | 401, 404 |
| `/orders/:id` | DELETE | customer (own), staff | 204 (removes the order) | 401, 403, 404 |
| `/orders/:id/status` | PATCH | staff, restaurant, courier (per transition table) | 200 | 401, 403, 404, 409 |
| `/support/triage` | POST | any signed-in user | 201 | 400, 401 |
| `/health` | GET | Public | 200 | none |
| `/`, `/block` | GET | VERIFY (not seen) | 200 | VERIFY |

WebSockets: `OrdersGateway` (`watchOrder`, unauthenticated, see GAPS.md) and `RestaurantsGateway` (access token on connect, `watchRestaurant` for the restaurant's own room or staff).
## 4. Architecture

### Layer Diagram

```text
┌─────────────────────────────────────────────────────┐
│  HTTP / WebSocket: Controllers, Gateways            │
├─────────────────────────────────────────────────────┤
│  Application Services: OrdersService, AuthService   │
├─────────────────────────────────────────────────────┤
│  Domain: OrderPolicy, Status Machine, Errors        │
├─────────────────────────────────────────────────────┤
│  Infrastructure: Repositories, Storage, Mail, AI    │
└─────────────────────────────────────────────────────┘
```

### Module Graph

```text
AppModule
 ├── ConfigModule (Global, validated at boot)
 ├── LoggerModule (pino)
 ├── ThrottlerModule (Global guard)
 ├── BullModule (Redis connection)
 ├── EventEmitterModule
 ├── CommonModule (Storage, Mailer, AI)
 ├── UsersModule (Exports UsersService)
 ├── AuthModule (Imports Users, Passport, Jwt; JwtModule reads JWT_ACCESS_SECRET via ConfigService)
 ├── RestaurantsModule (VERIFY imports)
 ├── DishesModule (VERIFY imports)
 ├── OrdersModule (VERIFY imports)
 ├── JobsModule (VERIFY imports)
 └── SupportModule (VERIFY imports)
```

Global guards run in this order: `ThrottlerGuard`, then `JwtAuthGuard`, then `RolesGuard`.

## 5. Cross-Cutting Concerns

| Concern | Mechanism | One sentence |
|---|---|---|
| Authentication | Global `JwtAuthGuard`, `@Public` to opt out | Every route needs a token unless it says otherwise |
| Authorization | Global `RolesGuard` with `@Roles`, plus `OrderOwnershipGuard` | Roles at the route; ownership against the resource |
| Token secrets | `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, both required | Access and refresh tokens use different secrets, so one cannot stand in for the other |
| Validation | Global `ValidationPipe`, whitelist on | Undeclared fields are rejected, not ignored |
| Errors | One filter, one 5-field shape, a request id | Every failure looks the same to a client |
| Logging | Pino, redacted, with a correlation id | One structured line per request, no secrets |
| Configuration | One validated module, fails at boot | A missing variable stops the process starting |
| Rate limiting | Global throttle, strict on auth routes | 300/min globally; 3 registers per hour and 5 logins per 15 minutes; counts live in memory and reset on restart |
| Async work | Queue for durable work, events for pushes | If losing it matters, it goes in a queue |

## 6. Five Decision Records

### D1: Money is stored as integer santim

**Context:** Floating-point cannot represent 0.1 exactly.
**Decision:** Prices, totals and fees are integers of santim; formatting happens once, at the edge.
**Consequence:** Every DTO field is `*Santim`; division by 100 happens only in `formatEtb`.
**Status:** Accepted.

### D2: A stranger's resource returns 404, not 403

**Context:** 403 lets a caller enumerate which IDs exist.
**Decision:** All resource-level refusals are 404; action-level refusals on a visible resource are 403.
**Consequence:** A developer debugging a permission bug sees "not found". Mitigated by logging the real reason.
**Status:** Accepted.

### D3: Persistence is behind a repository interface

**Context:** The in-memory Map is not production-ready.
**Decision:** Services depend on repository interfaces, not concrete classes.
**Consequence:** Swapping to PostgreSQL requires changing one line in the module.
**Status:** Accepted.

### D4: A failed notification is retried, not lost

**Context:** Sending email inside the request handler means a provider outage fails an order.
**Decision:** Email and AI triage are enqueued to BullMQ with 5 attempts and exponential backoff.
**Consequence:** A provider outage does not block the HTTP response.
**Status:** Accepted.

### D5: Roles come from the server, never the request

**Context:** If registration accepted a role field, anyone could register as staff.
**Decision:** `AuthService.rolesFor` assigns roles; in development, `STAFF_EMAILS` lists staff emails.
**Consequence:** Staff cannot be created through the API; production needs a seed script or admin route. The `STAFF_EMAILS` shortcut does not verify email ownership, so it is for development and testing only.
**Status:** Accepted for Module 4.

### D6: No payments integration

**Context:** TeleBirr integration is a full module of its own.
**Decision:** Payments are explicitly out of scope for Module 4.
**Consequence:** Orders end at DELIVERED without a payment record. Documented in GAPS.md.
**Status:** Accepted.

## 7. Known Divergences

| # | This document says | The code does | Day |
|---|---|---|---|
| 1 | OrderLine captures the price | It reads `dish.price` | 72 |
| 2 | PREPARING cannot go to PENDING | It can | 72 |
| 3 | Every collection is a Page | `/dishes` is an array | 72 |
| 4 | Dishes are editable | No PATCH exists | 73 |
| 5 | Logout clears the refresh hash | Not implemented | 73 |
| 6 | All money fields are santim | `DishDto.price` is decimal | 72 |
| 7 | Each status transition belongs to one role | `PATCH /orders/:id/status` allows staff, restaurant and courier for any transition | 71 |
| 8 | Only customers place orders | `POST /orders` has no role check | 71 |
| 9 | Refresh tokens are usable | They are issued, but no endpoint verifies them | 71 |
| 10 | The Postman suite proves the 429 and upload rules | The 429 test has no assertion and the upload test sends no file | 71 |