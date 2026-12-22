# Lumen LMS API
[![CI](https://github.com/almas735/lumen-lms-api/actions/workflows/ci.yml/badge.svg)](https://github.com/almas735/lumen-lms-api/actions/workflows/ci.yml)

Express + TypeScript + Prisma + PostgreSQL. This is the REST API behind Lumen LMS. The web app and the one-command
Docker setup are in the web repository: https://github.com/almas735/lumen-lms-web

**Live API:** https://lumen-lms-api-dl2l.onrender.com/api/health (the free server sleeps when idle and can take up to
a minute to wake)

## Run it

The easiest way is `docker compose up --build` in the web repository, which starts the database, this API and the web
app. To run the API alone for development you need Node 24, pnpm 11 and Docker (for PostgreSQL):

1. `docker compose up -d` (starts PostgreSQL)
2. `pnpm install`
3. Copy `.env.example` to `.env`
4. `pnpm exec prisma migrate dev`
5. `pnpm exec prisma db seed`
6. `pnpm dev` (runs on http://localhost:4000)

Demo accounts are created by the seed. The password for all of them is `Password123`: `admin@lumen.dev`,
`priya@lumen.dev` (instructor) and `sam@lumen.dev` (student).

| Script | What it does |
|--------|--------------|
| `pnpm dev` | Development server with reload |
| `pnpm build` and `pnpm start` | Compile to `dist` and run it |
| `pnpm test` | All unit and API tests |
| `pnpm test:coverage` | The same, with a coverage report (CI requires 60 percent of lines) |
| `pnpm lint` | ESLint |

## Testing

171 unit and API tests (Vitest and Supertest) cover every endpoint with its success and failure status codes, plus
focused unit tests for grading, progress, slugs, permissions and validation.

The tests use their own database, `lumen_test`, so they never touch your development data. One-time setup (the
Postgres container must be running):

    docker compose exec postgres psql -U postgres -c "CREATE DATABASE lumen_test;"
    DATABASE_URL=postgresql://postgres:postgres@localhost:5432/lumen_test pnpm exec prisma migrate deploy

Then run `pnpm test`. What happens:

- Before the run, every table in `lumen_test` is emptied, so every run starts clean.
- The address comes from `TEST_DATABASE_URL` (see `.env.example`). If it is not set, the default is `lumen_test` on
  localhost.
- If the database name does not end in `_test`, the run stops immediately with "Refusing to run tests". This protects
  your real data.
- Every test builds its own users and courses, so no test depends on another. Date-dependent tests run at a frozen date.
- After you add a migration, apply it to the test database again with the `migrate deploy` command above.

Direct API testing: see the Postman collection for requests independent of the frontend.

## Deployment

The `Dockerfile` installs, generates the Prisma client, builds, runs migrations on start and then starts the server. In
CI, a run on `main` that passes lint, type check, tests and build calls the Render deploy hook, so only tested code is
deployed. The database is Neon PostgreSQL.

## Documentation

- [API reference](docs/api.md) and [architecture](docs/architecture.md)
- [Performance notes](docs/performance.md)
- [Decision records](docs/decisions) - one short file per real decision
