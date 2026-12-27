# Lumen LMS - Architecture

## The big picture

```mermaid
flowchart LR
  B["Browser"] -->|"pages and /api requests"| W["Web app<br/>Next.js<br/>Vercel, or port 3000"]
  W -->|"/api/* forwarded by a rewrite"| A["API<br/>Express + TypeScript<br/>Render, or port 4000"]
  A -->|"Prisma"| D[("PostgreSQL<br/>Neon, or a Docker container")]
```

The browser only ever talks to the web app. The web app forwards every `/api/...` request to the API, and the API is the
only thing that talks to the database. The reasoning is in decision 0004: it keeps the login cookies first-party, so they
work in every browser, including Safari on an iPhone. Locally, `docker compose up --build` in the web repository starts
all three parts.

| Part | Where it runs in production | Notes |
|------|-----------------------------|-------|
| Web app | Vercel | Deploys on every merge to `main` |
| API | Render (Docker) | Deploys from CI after the tests pass; runs `prisma migrate deploy` on start |
| Database | Neon PostgreSQL | One database, created and changed only by migrations |

## How a request travels through the API

Every request goes through the same layers, and each layer has one job:

1. **Shared middleware** - reads the JSON body and cookies, writes one log line per request.
2. **Router** - matches the path to a file in `src/routes/` (`auth`, `courses`, `content`, `progress`, `quiz`,
   `dashboard`, `notifications`, `admin`).
3. **`requireAuth`** - checks the login cookie and loads the user from the database. Answers `401` if there is none.
4. **Permissions** - `requireRole(...)` for role-only endpoints, and `canManage(user, ownerId)` for "the owner or an admin"
   checks. Answers `403`.
5. **Validation** - Zod checks the body, and `isValidUuid` checks ids in the path. Answers `400` with the field names.
6. **Logic** - the rules live in small pure functions in `src/lib/` (`grading`, `progress`, `slug`, `permissions`,
   `ordering`, `notify`) and are unit tested on their own. Prisma does the queries.
7. **Response** - the JSON result, or an `AppError` that the error handler turns into
   `{ "error": { "code", "message", "details" } }`. An unexpected error is logged on the server and returned as a generic
   `500`, never with technical detail.

Example, a student presses Enroll:

1. The page calls `POST /api/courses/:id/enroll`; the web app forwards it to the API.
2. `requireAuth` identifies the student and `requireRole("STUDENT")` lets them through.
3. The id is checked, then the course must exist and be published (`404` otherwise), and the student must not already be
   enrolled (`409`).
4. One enrollment and one progress row per lesson are created.
5. A notification is created. This never throws: a failure there cannot break the enrollment.
6. The API answers `201`, and the page shows "You are enrolled" and asks for the course outline.

## Auth flow, end to end

1. **Sign up or log in** (`/api/auth/register`, `/api/auth/login`). The API sets two httpOnly cookies: a 15-minute access
   token (JWT) and a 7-day refresh token. The refresh token is stored in the database only as a SHA-256 hash.
2. **Every protected request** runs `requireAuth`, which verifies the access token and then loads the user from the
   database again. It never trusts the role inside the token, so a role change or a deleted account takes effect at once.
3. **Who is logged in?** On every page load the web app calls `GET /api/auth/session`. It always answers `200`: the user,
   or `{ user: null, canRefresh }`. If the access token has expired and a refresh cookie exists, the web app calls
   `POST /api/auth/refresh` once and asks again. A visitor therefore never causes a red `401` in the console.
4. **Refresh** rotates the token: the old one is revoked and a new pair is issued. `apiFetch` also refreshes once and
   retries when a request comes back `401` in the middle of a session.
5. **Log out** revokes the refresh token in the database and clears the cookies.
6. **Abuse limits** (in memory, see known issues): 6 failed logins per email per 15 minutes, 60 sign-up attempts and 120
   refresh attempts per address per 15 minutes. Over the limit the API answers `429 TOO_MANY_ATTEMPTS`.

Roles are `STUDENT`, `INSTRUCTOR` and `ADMIN`. Only the first two can be chosen at sign-up.

## Data model

```mermaid
erDiagram
    USERS ||--o{ COURSES : teaches
    USERS ||--o{ REFRESH_TOKENS : has
    USERS ||--o{ ENROLLMENTS : enrolls_in
    USERS ||--o{ NOTIFICATIONS : receives
    COURSES ||--o{ MODULES : contains
    MODULES ||--o{ LESSONS : contains
    COURSES ||--o{ ENROLLMENTS : has
    ENROLLMENTS ||--o{ LESSON_PROGRESS : tracks
    LESSONS ||--o{ LESSON_PROGRESS : tracked_in
    LESSONS ||--o| QUIZZES : has
    QUIZZES ||--o{ QUESTIONS : contains
    QUESTIONS ||--o{ ANSWER_OPTIONS : offers
    QUIZZES ||--o{ QUIZ_ATTEMPTS : has
    ENROLLMENTS ||--o{ QUIZ_ATTEMPTS : makes
    QUIZ_ATTEMPTS ||--o{ ATTEMPT_ANSWERS : records

    USERS { uuid id PK
            text email UK
            text full_name
            enum role
            timestamptz deleted_at }
    COURSES { uuid id PK
              text slug UK
              uuid instructor_id FK
              enum status
              enum level
              timestamptz deleted_at }
    MODULES { uuid id PK
              uuid course_id FK
              int position }
    LESSONS { uuid id PK
              uuid module_id FK
              text content_md
              int position }
    ENROLLMENTS { uuid id PK
                  uuid course_id FK
                  uuid student_id FK
                  enum status }
    LESSON_PROGRESS { uuid id PK
                      uuid enrollment_id FK
                      uuid lesson_id FK
                      enum status
                      timestamptz last_viewed_at }
    QUIZZES { uuid id PK
              uuid lesson_id FK
              int passing_score_percent }
    QUESTIONS { uuid id PK
                uuid quiz_id FK
                int position }
    ANSWER_OPTIONS { uuid id PK
                     uuid question_id FK
                     bool is_correct }
    QUIZ_ATTEMPTS { uuid id PK
                    uuid quiz_id FK
                    uuid enrollment_id FK
                    int score_percent
                    bool passed }
    ATTEMPT_ANSWERS { uuid id PK
                      uuid attempt_id FK
                      uuid selected_option_id FK
                      bool is_correct }
    NOTIFICATIONS { uuid id PK
                    uuid user_id FK
                    enum type
                    timestamptz read_at }
    REFRESH_TOKENS { uuid id PK
                     uuid user_id FK
                     text token_hash
                     timestamptz expires_at }
```

Rules the schema enforces:
- Users and courses are soft deleted (`deleted_at`), see decision 0001.
- One enrollment per student and course, and one progress row per enrollment and lesson.
- One quiz per lesson. Quiz answers are graded on the server, and the correct answers are never sent to a student before
  they submit.
- Deleting a course, module or lesson removes what hangs below it.

## Where things live

| Folder | What is in it |
|--------|---------------|
| `src/routes/` | One file per area of the API, each with its own tests |
| `src/middleware/` | `requireAuth`, `requireRole`, the error handler, the request logger |
| `src/lib/` | Pure logic (grading, progress, slugs, permissions, ordering, rate limiting) and the Prisma client |
| `prisma/` | The schema, the migrations and the seed |
| `docs/decisions/` | One short file per real design decision |
