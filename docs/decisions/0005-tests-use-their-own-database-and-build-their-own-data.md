# 0005 - Tests use their own database and build their own data

**Context.** The specification says no test may depend on another test, on today's date, or on random values.

**Options.**
1. Run each test in a transaction and roll it back.
2. Share one seeded fixture between tests.
3. A separate database, emptied once per run, where every test creates its own uniquely named data.

**Decision.** Option 3. `lumen_test` is emptied before the run, and the run refuses any database name that does not end
in `_test`. Helpers create users, courses and logins. Tests that depend on dates freeze the clock.

**Why.** The app opens its own database connections while handling requests, so a per-test transaction does not
isolate anything. A shared fixture hides coupling between tests.

**Costs.** Data piles up inside one run, and tests build more setup than they would with a shared fixture.
