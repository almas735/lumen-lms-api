# 0004 - The browser calls the API through the web app

**Context.** The web app (Vercel) and the API (Render) are different sites. Login cookies set by the API would be
third-party cookies for the web app. Safari blocks those by default and other browsers are tightening, which would log
iPhone users out.

**Options.**
1. Cross-site cookies (`SameSite=None`), which depend on every browser allowing third-party cookies.
2. Buy a domain so both apps share one registrable domain.
3. Let the web app forward `/api` to the API, so the browser only talks to its own address.

**Decision.** Option 3. `next.config.ts` rewrites `/api/:path*` to the API address.

**Why.** It works in every browser, needs no domain, and the cookies are first-party and `SameSite=Lax`. CORS no longer
matters for browser calls.

**Costs.** One extra network hop. The API address is fixed at build time, so changing it means rebuilding the web app.
