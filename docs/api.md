# Lumen LMS - API Contract

Base URL (development): `http://localhost:4000`

All list endpoints return: `{ "data": [...], "meta": { "page": 1, "pageSize": 12, "total": 20, "totalPages": 2 } }`

All errors return: `{ "error": { "code": "SOME_CODE", "message": "Human readable message", "details": [{ "field": "email", "message": "..." }] } }` - `details` is only present for validation errors.

## Auth

### POST /api/auth/register
Body: `{ fullName, email, password, role }` - role must be `STUDENT` or `INSTRUCTOR`.
- `201` - `{ user }`, sets access_token and refresh_token cookies
- `400` - validation error
- `409` - `EMAIL_TAKEN`

### POST /api/auth/login
Body: `{ email, password }`
- `200` - `{ user }`, sets cookies
- `401` - `INVALID_CREDENTIALS`
- `429` - `TOO_MANY_ATTEMPTS` (6 failed attempts per email in 15 minutes)

### POST /api/auth/refresh
No body. Reads refresh_token cookie, rotates it.
- `200` - `{ user }`, new cookies set
- `401` - session expired

### POST /api/auth/logout
- `204` - cookies cleared, refresh token revoked in the database

### GET /api/auth/me
- `200` - `{ user }`
- `401` - not logged in

### GET /api/auth/session
Public. Like `/me`, but it never answers `401`, so the web app can ask who is logged in on every page load without a red error in the browser console. `/me` is unchanged.
- `200` - `{ user }` when the caller is logged in
- `200` - `{ user: null, canRefresh }` when the caller is not logged in, or the short-lived access token has expired. `canRefresh` is true when a refresh_token cookie is present, so the caller can call `POST /api/auth/refresh` once and ask again

## Courses

### GET /api/courses
Public. Query params: `page`, `search`, `level`.
- `200` - paginated list of published courses only

### GET /api/instructor/courses
Instructor only. Query: `status` (DRAFT/PUBLISHED/ARCHIVED).
- `200` - `{ data }`, the caller's own courses including drafts

### POST /api/courses
Instructor only.
Body: `{ title, summary, description?, level, thumbnailUrl? }`
- `201` - `{ course }`, always created as DRAFT

### GET /api/courses/:slug
Public for published courses. Owner or admin only for draft/archived.
- `200` - `{ course }`
- `404` - not found, or not visible to this caller

### PATCH /api/courses/:id
Owner or admin only.
- `200` - `{ course }`
- `403` - not the owner

### DELETE /api/courses/:id
Owner or admin only. Soft delete.
- `204`

### POST /api/courses/:id/publish
Owner or admin only. Requires title, summary, and description all present.
- `200` - `{ course }`
- `400` - `INCOMPLETE_COURSE`, with details listing the missing fields
- `409` - `MUST_UNARCHIVE_FIRST`

### POST /api/courses/:id/unpublish
- `200` - `{ course }`

### POST /api/courses/:id/archive
- `200` - `{ course }`

## Admin

### GET /api/admin/users
Admin only. Query: `search`.
- `200` - `{ data }`

### PATCH /api/admin/users/:id/role
Admin only. Body: `{ role }`
- `200` - `{ user }`
- `400` - `CANNOT_CHANGE_OWN_ROLE`

### DELETE /api/admin/users/:id
Admin only. Soft delete.
- `204`
- `409` - `HAS_PUBLISHED_COURSES`, blocked if the instructor still has published courses

## Health

### GET /api/health
- `200` - `{ status: "ok" }`

## Dashboard

### GET /api/dashboard
Any logged-in user. One call returns everything the dashboard page needs, shaped by the caller's role.
- `401` - not logged in
- `200` for a **student**:
  - `role` (`"STUDENT"`) and `hasEnrollments` (false shows the first-time welcome state)
  - `stats`: `coursesInProgress`, `coursesCompleted`, `lessonsLast7Days`, `quizzesPassed` (distinct quizzes passed)
  - `continueLearning`: `{ courseTitle, courseSlug, lessonId, lessonTitle, completedLessons, totalLessons }` for the most recently active course, resumed at its first unfinished lesson, or `null`
  - `activity`: seven `{ date, studied }` entries, one per UTC day, oldest first
  - `recommendations`: up to three published courses the student is not enrolled in and does not teach (`id`, `title`, `slug`, `summary`, `level`), newest first
  - `notifications`: the latest five, and `unreadCount`
- `200` for an **instructor**:
  - `role` (`"INSTRUCTOR"`)
  - `stats`: `coursesPublished`, `totalStudents` (distinct students), `averageCompletion` (percent), `quizPassRate` (percent, or `null` when there are no attempts yet)
  - `perCourse`: for each course `{ id, title, status, enrolledCount, averageProgress, completionCount }`
  - `enrollmentsLast30Days`: thirty `{ date, count }` entries, oldest first
  - `inactiveStudents`: up to twenty students with an active enrollment and no activity for 14 days or more, oldest first (`studentName`, `courseId`, `courseTitle`, `lastActiveAt`). The enrollment date counts as activity when a student has done nothing else
  - `needsAttention`: draft courses with no lessons yet (`id`, `title`)
- `200` for an **admin**: `{ role: "ADMIN", userCount }`

## Notifications

The server creates notifications; clients only read them. Types: `ENROLLMENT_CONFIRMED`, `QUIZ_PASSED`, `COURSE_COMPLETED` (to the student), `NEW_LESSON` (to every student enrolled in the course) and `NEW_STUDENT` (to the instructor). A failure to create a notification never breaks the action that caused it. All endpoints need a login (`401` otherwise) and only ever touch the caller's own notifications.

### GET /api/notifications
- `200` - `{ data, unreadCount }`, newest first, at most 30

### GET /api/notifications/unread-count
- `200` - `{ unreadCount }`

### POST /api/notifications/read-all
No body.
- `200` - `{ updated }`, the number of notifications that were unread

### POST /api/notifications/:id/read
Marking an already-read notification again is harmless.
- `200` - `{ notification }`
- `400` - `INVALID_ID`
- `404` - `NOT_FOUND`, also for a notification that belongs to someone else
