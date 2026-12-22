# 0006 - Browser tests and the compose file live in the web repository

**Context.** The programme assumed one repository. The project was split into an API repository and a web repository.
Phase 3 needs one `docker compose up` and browser journeys that start both apps.

**Options.**
1. A third repository that ties the two together.
2. Put them in the API repository.
3. Put them in the web repository.

**Decision.** Option 3. The compose file builds the API straight from its GitHub address. The CI browser job checks out
the API repository and starts it next to a PostgreSQL service.

**Why.** The tests drive a browser, which is the web app's concern. A stranger needs one clone, and there is no third
repository to maintain.

**Costs.** Web CI depends on the API's `main` branch. A broken API `main` fails web CI, which is a useful signal.
