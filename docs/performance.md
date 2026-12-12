# Performance notes (Phase 3, section 3.6)

All numbers were measured on the seeded demo data. API numbers come from a local run with Postgres statement
logging switched on. Web numbers come from Lighthouse (mobile, incognito window) on the live Vercel site.

## Three fixes, with before and after

| # | Fix | Before | After |
|---|-----|--------|-------|
| 1 | Roster endpoint: one grouped query instead of two queries per student | 25 SQL queries, 38 ms (10 students) | 7 queries, 26 ms |
| 2 | My Learning endpoint: grouped queries instead of two queries per course | 7 queries, 19 ms (2 courses) | 6 queries, 15 ms |
| 3 | Course page hero image: fixed size, high fetch priority | Lighthouse 83 (runs 84, 83), CLS and LCP amber | Runs 83, 89, 97 (median 89), CLS 0, LCP 1.8 s |

The roster used about 5 queries plus 2 per student. It is now a flat 7 at any class size. Figures for larger
classes were calculated from that formula, not measured.

## API response times (seeded data, local, median of 5 requests)

Every endpoint is far below the 300 ms limit. The slowest is the roster at 26 ms. The catalog takes 14 ms, a lesson
20 ms, the student dashboard 16 ms and the instructor dashboard 19 ms.

## Lighthouse, mobile

| Page | Runs | Notes |
|------|------|-------|
| Course catalog | 90, 91, 92 | Passes |
| Course detail | 83, 89, 97 | LCP 1.8 s, CLS 0, TBT 190 ms on the best run. The first run came straight after a deploy |
| Lesson viewer (logged in) | 93, 86 | Passes, with the smallest margin |

Lighthouse varies by about 5 points between runs, so the course page figure above is the median of three runs.
