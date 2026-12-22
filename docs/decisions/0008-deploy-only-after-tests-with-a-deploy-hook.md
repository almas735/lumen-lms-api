# 0008 - The API deploys only after the tests pass, through a deploy hook

**Context.** Render's auto-deploy options sit behind a paid prompt, and the API had silently stopped deploying: the live
server was 17 days behind `main` before anyone noticed.

**Options.**
1. Rely on Render's own auto-deploy.
2. A CI job that calls a Render deploy hook after the tests pass.

**Decision.** Option 2. The `deploy` job runs only on `main`, only after the test job succeeds, and calls a hook whose
address is stored as a GitHub secret.

**Why.** Only tested code is deployed, and every deploy is visible in the Actions tab.

**Costs.** One secret to manage. The web app on Vercel still deploys on every merge to `main`, independent of the
browser-test job.
