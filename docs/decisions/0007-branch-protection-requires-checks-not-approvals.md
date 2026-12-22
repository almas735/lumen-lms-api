# 0007 - Branch protection requires a pull request and passing checks, not approvals

**Context.** There is one developer. GitHub does not let you approve your own pull request, and the programme requires
that nothing is pushed directly to `main`. Shashi reviews at the milestone reviews.

**Options.**
1. Require one approving review, which blocks every merge.
2. No protection.
3. Require a pull request and the passing CI checks, with zero required approvals.

**Decision.** Option 3. Both repositories are public so that GitHub enforces the rule on the free plan.

**Why.** CI is the gate that every change passes. Nothing reaches `main` without a pull request.

**Costs.** No second pair of eyes on each change. Revisit this when more people contribute.
