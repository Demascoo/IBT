# Addis Eats API

A food-delivery backend for Addis Ababa, built with NestJS. Customers order dishes from restaurants, restaurant owners accept orders, couriers collect and deliver them, and staff administer the system.

- Base URL: `http://localhost:3000/api/v1`
- API docs (Swagger): `http://localhost:3000/docs`
- Data is in-memory behind a repository interface (a real database is added later)

## Requirements

- Node.js 22 or newer
- Docker (for Redis, used by the job queue)
- Git

## Quick start

```bash
git clone https://github.com/Demascoo/IBT.git
   codeops-portfolio/Module-04/Day70/addis-eats-api
cd addis-eats-api

cp .env.example .env
docker compose up -d redis

npm ci
npm run seed                  # creates demo restaurants, dishes and orders
npm run start:dev             # API on http://localhost:3000
```

Check that it is alive:

```bash
curl http://localhost:3000/api/v1/health
```

## Running the checks

Start the API first (see Quick start), then in a second terminal:

| Command            | What it checks                                  |
| ------------------ | ----------------------------------------------- |
| `npm run test`     | Unit tests (Jest)                               |
| `npm run test:api` | Postman collection through Newman (64 requests) |

## Further reading

- `DESIGN.md` for decisions and diagrams
- `GAPS.md` for what is missing and why
- `SECURITY.md` for audits and results
