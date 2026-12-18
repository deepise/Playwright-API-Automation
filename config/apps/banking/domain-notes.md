# Domain notes: InsightBox API

Read by Claude before generating or updating tests (prompts/generate.md, prompts/update.md).
Keep it short and factual. Only state what the spec, the BRD or the API team has confirmed, with the
source. Mark anything else **(assumption)**. Where this file and the BRD differ, this file wins.

Sources: BRD "2.8. API Integration Flow" (screen-by-screen API usage, 2.8.x) and "3. Backend Platform"
(3.5.x one page per endpoint, 3.6.x data model, 3.3.x configuration); the spec in data/swagger.
Error code catalogue: BRD 2.8.0 "API Error Codes" (`data/brd/2-8-0-api-error-codes.md`).

## API conventions (from the spec; every module)
- **Envelope.** Success: `{ httpStatus, message, traceId, data }`. Error: `{ appCode, httpStatus, httpError, message, data, traceId }`; for `400 / 0001` `data` lists the validation messages. Assert errors with `toHaveStatus` + `toHaveAppCode`.
- **Strict input.** An unknown or server-owned body property, or any query parameter a route does not declare, is `400 / 0001`. Invalid JSON is `400 / 0001` too.
- **Idempotency-Key** (create-style mutations that document it): 1–100 chars of `A-Z a-z 0-9 . _ : -`. Missing: `428` (module code, e.g. `3017`, `2025`). Same key, different body: `409` (e.g. `3021`). Same key, same body: the original response is replayed. Use `random.uuid()` per request.
- **If-Match** (update-style mutations that document it): the resource's current ETag. Missing: `428`; stale: `412 / 2014` "Resource changed". Get the ETag from a GET of the resource first.
- **Not found** is `404` with a module code; many routes also answer 404 when the resource is outside the caller's scope.
- **Recent MFA** (`403 / 2009`) is handled by the framework (`auth: 'auto'`); do not test it per endpoint.
- **Not testable, do not write tests for:** `429` rate limits, `500`, `503`, `413` (unless a module's BRD gives a size limit worth checking), `403 / 1043` (password change required: the test users never are).

## Roles (profile `roles`)
SuperAdmin (`super-admin`, default), SalesHead (`sales-head`), Sales Manager (`sales-manager`), Sales Executive (`sales-executive`). Many platform routes say "Needs a current effective PLATFORM SUPER_ADMIN assignment": run those as `super-admin`. Sales routes: use the role the BRD page names. No role-permission (403 matrix) tests unless asked.

## Who acts: the BRD's role, not the Super Admin
The Super Admin may do almost everything, so tests drifted to it. Act as the role the BRD names for the action;
use the Super Admin only where the BRD makes it the actor (Super-Admin-only routes, its explicit override, the root
fallback) and for set-up or clean-up only it can do (inviting users).
- **Approval routing** (`config/apps/banking/routing.ts`): a submitted prospect, an Executive's or a Manager's, goes
  to the nearest Sales Head in the maker's reporting line, else the Super Admin root, never to a Manager (BRD 3.5.11.1,
  3.5.12.0 D6). An Executive's target reassignment goes to their direct Sales Manager, else the nearest Sales Head,
  else the root (BRD 3.5.12 "Reviewer routing"). Decide as that reviewer; a reviewer the request is not routed to
  gets `404 / 5001`; the maker `403 / 5003`; the Super Admin may decide any request (BRD 3.5.12.3, 3.5.12.4).
- Reassign Reviewer (3.5.12.5) and the OVERSIGHT list are Super Admin only; the review summary (3.5.12.7) is Super
  Admin or Sales Head.
- A Sales Head never submits for approval: their prospect is ACCEPTED at once (BRD 3.5.11.1).

## Confirmed by the API team (these override the BRD where they differ)
- **Access token lifetime is 24 hours** (confirmed 2026-12-16). BRD 2.8.4 still says 10 minutes; the BRD is outdated. Do not write tests that expect a 10-minute expiry. A test may check that `accessTokenExpiresAt` is in the future.
- **OTP challenge rules** are on separate BRD pages (3.3.2.2 non-secret config, 3.5.1.2 Verify Login MFA): an OTP challenge lives 600 s (then `401 / 1005`); 5 wrong codes per challenge, counted across resends: wrong codes while attempts remain are `401 / 1004`, the one that uses up the last attempt is `403 / 1006`, and later attempts must fail. Wrong OTPs never count toward the account lock (only wrong passwords do).
- **Lockout is 3 wrong passwords in 15 min, 30 min lock** (2.8.2, 3.5.1.1 "now 3 (was 5)"). The config page 3.3.2.2 still lists `IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS = 5` and `IDENTITY_ACCESS_TOKEN_TTL_MINUTES = 10`; both are outdated there.

## Test data on the shared dev environment
- Everything a test creates is recognisable: names start with `QA ` and codes with `QA_` (respect the field's pattern and length). Never reuse or modify data a test did not create, except the logged-in test user's own read-only views.
- Prefer deactivate/archive over delete when the API offers it; clean up in the same test when possible.
- Never use real personal data; emails via `random.email()` (example.test domain).
- **Users a test needs active** (a second Executive, an active bank user): create them with `config/apps/banking/test-users.ts` (`newSalesUser`, `inviteAndActivate`, `managerOf`, `deactivateUser`). Their address is `<test mailbox>+<number>@...` (`mail.address()`), the invitation link is read from that mailbox, and accepting it makes the user ACTIVE (BRD 2.8.7, 2.8.9). Deactivate them afterwards; their open work moves to their manager (BRD 3.5.3.19).
- These users are named `ZZ QA ...`, the one exception to the `QA ` prefix: pickers sort by name, so parallel tests do not pick them.
- Identity allows 10 invitations per user and minute: create one user per file or flow, not per test.

## Sensitive data
- Never log or assert passwords, OTPs, tokens, or invitation/reset tokens. Add any sent secret to `toNotLeak([...])`.
