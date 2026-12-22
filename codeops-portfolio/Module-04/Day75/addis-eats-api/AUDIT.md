# System Inventory

| Concern | What exists | Since | Owned By |
|---------|-------------|-------|----------|
| Resources | Restaurants, dishes, orders, users | Day 55 | `src/orders/`, `src/restaurants/` |
| Validation | DTOs, global pipe, custom validators | Day 58 | `src/orders/dto/`, `src/main.ts` |
| Errors | One filter, one 5-field shape | Day 58 | `src/common/filters/all-exceptions.filter.ts` |
| Logging | Pino, redaction, interceptor | Day 60 | `src/common/interceptors/logging.interceptor.ts` |
| Docs | Swagger, served at `/docs` | Day 60 | `src/main.ts` |
| Auth | argon2, JWT, refresh | Day 61 | `src/auth/` |
| Access Control | RolesGuard, OwnershipGuard | Day 62 | `src/auth/roles.guard.ts`, `src/orders/guards/` |
| Security | Helmet, CORS, Rate Limiting | Day 63 | `src/main.ts`, `src/app.module.ts` |
| Storage | Interface, Local Disk, Magic numbers | Day 64 | `src/common/storage/`, `src/common/validators/` |
| Notifications | Mailer Interface, HTML files | Day 65 | `src/common/mail/` |
| Real-time | WebSocket Gateway, Rooms | Day 66 | `src/orders/orders.gateway.ts` |
| AI | AiService interface, Prompts | Day 67 | `src/common/ai/`, `src/support/` |
| Background Jobs | BullMQ, Redis, Processors | Day 68 | `src/jobs/` |
| Testing | Postman Collection, Newman | Day 69 | `postman/` |












# Module Graph

AppModule
 ├── ConfigModule (Global)
 ├── LoggerModule (Global)
 ├── ThrottlerModule (Global)
 ├── BullModule (Global Queue Connection)
 ├── CommonModule (Storage, Mailer, AI)
 ├── UsersModule (Exports UsersService)
 ├── AuthModule (Imports Users, Common)
 ├── RestaurantsModule (Imports Common, Orders)
 ├── DishesModule (Imports Common)
 ├── OrdersModule (Imports Auth, Common, Jobs)
 ├── JobsModule (Imports Common)
 └── SupportModule (Imports Common, Jobs)

# Rule: Arrows only point down. If a lower module imports a higher one, you have a circular dependency (forwardRef).






# Routes

AppController (/api)
{/api, GET}

{/api/block, GET}

HealthController (/api/health)
{/api/health, GET}

AuthController (/api/auth)
{/api/auth/register, POST}

{/api/auth/login, POST}

RestaurantsController (/api/restaurants)
{/api/restaurants, GET}

{/api/restaurants/:id, GET}

{/api/restaurants, POST}

{/api/restaurants/:id/image, POST}

DishesController (/api/dishes)
{/api/dishes, GET}

{/api/dishes/:id, GET}

{/api/dishes, POST}

OrdersController (/api/orders)
{/api/orders, GET}

{/api/orders/:id, GET}

{/api/orders, POST}

{/api/orders/:id/status, PATCH}

{/api/orders/:id, DELETE}

SupportController (/api/support)
{/api/support/triage, POST}

Total: 18 routes
Add to AUDIT.md
markdown
# API Surface
- Total Routes: 18








# Integration Debt Audit

| Check | Before | After | Note |
|-------|--------|-------|------|
| `process.env` outside config | 5 | 0 | Move 5 refs (app.module ×3, auth.module ×1, jwt.strategy ×1) to `app.config.ts` |
| `console.log` in src/ | 2 | 0 | Replace with Pino Logger |
| `ApiKeyGuard` in src/ | 0 | 0 | Already removed; deleted empty `src/common/guards/` dir |
| `forwardRef` in src/ | 0 | 0 | No circular deps |
| `santim / 100` in src/ | 0 | 0 | No backend conversion; money stays integer santim |