# CLAUDE.md: API test framework

Domain-agnostic API test framework. Claude **generates and updates** Playwright `.spec.ts` API tests locally; CI **only executes** them.

> Build in progress: Phases 1–3 (config, source fetching, spec fixtures + auth) are done. See README "Build status". Prompts and templates arrive in Phase 4.

## Tests

- TypeScript specs only: `tests/api/<module>/*.spec.ts` (positive/negative), `tests/e2e/<module>/*.spec.ts` (flows). One `test()` per case. README §4 shows the shape; `tests/api/auth/*.spec.ts` are worked examples.
- Import from the fixtures file (`import { test, expect, random, requireEnv, requirement } from '../../fixtures'`), never from `@playwright/test`. Use the `api`, `user`, `otp`, `auth` fixtures; never build URLs, headers or tokens by hand.
- Title starts with a unique ID (`<MODULE>-API-001`, `<MODULE>-E2E-001`). Tag the type (`@positive`/`@negative`/`@e2e`) plus `@smoke`/`@regression`/`@security`/`@destructive` as fitting. Put BRD refs in `annotation: requirement('BRD 2.8.x')`.
- Never put auth endpoints, tokens or OTPs in `.env` or code. Login and step-up are flows in `config/apps/<profile>/auth.flows.ts`, named in the profile's `auth`.
- Leave `auth` at its default (`'auto'`: session, or recent MFA for `sensitiveEndpoints`). Set it only for auth negatives (`'none'`, `'invalid'`, `{ token }`).
- Role-based app: a spec runs as one role, `test.use({ role: '<key>' })` (from the profile's `roles.list`; omitted = `roles.default`). Pick the role the BRD says performs the action. Use `user.username`/`user.password`, never env credential names. No role-permission (403 matrix) tests unless asked.
- Tests that would lock a user use a dedicated user via `requireEnv('LOCKOUT_USERNAME', …)` (3 wrong passwords = 30 min lock). Never send a wrong password for a role user.
- Error responses: assert status and the API's code, `await expect(res).toHaveStatus(400)` + `toHaveAppCode('0001')`, not just the status.
- Every error response is checked with `await expect(res).toNotLeak([...])` (stack traces always; add the password / OTP that was sent).
- A request that sends an OTP mail (login, resend, step-up challenge) goes through `otp.read(() => api.post(...))`, even if the code is unused; otherwise the late mail could be taken by the next test.
- `tests/fixtures.ts`, `tests/_setup/*` and `src/runner/*` are generic: no per-module code there.
- Skips: `test.skip(true, 'reason')` inside the test. BRD vs spec conflict: `test.fixme(true, 'conflict: …')`.

## Sources (local only)

| Source | Command | Output |
|---|---|---|
| OpenAPI spec | `npm run fetch:swagger` | `data/swagger/current.json`, `previous.json`, `diff-<ts>.json`; `state.json › latestDiff` |
| BRD (Confluence tree) | `npm run fetch:brd` | `data/brd/<slug>.md` + `index.json` (`byModule` = module → page IDs) |

Always fetch fresh before generating; never work from memory. Read a module's BRD pages via `data/brd/index.json › byModule`, not by guessing file names. Don't edit files under `data/` by hand.

## Where things live

| What | Where |
|---|---|
| Env (validated per group, never read `.env` itself) | `config/env.ts`, `.env.example` |
| App under test: modules, swagger/BRD mapping, roles, sensitive endpoints | `config/apps/<APP_PROFILE>/app.profile.ts` |
| Login / step-up flows (TypeScript) | `config/apps/<APP_PROFILE>/auth.flows.ts` |
| Test fixtures, `expect` matchers | `src/runner/fixtures.ts`, `src/runner/matchers.ts` (re-exported by `tests/fixtures.ts`) |
| Domain glossary and invariants | `config/apps/<APP_PROFILE>/domain-notes.md` |
| Generic app-profile contract | `src/core/config/app-profile.schema.ts` |

Run `npm run config:check` at the start of a task to see which env groups are configured and which modules exist.

## Non-negotiable rules

1. **Core stays generic.** Nothing under `src/core`, `src/runner`, `scripts`, `prompts` or `templates` may name a domain (banking, accounts, transfers, …). Domain content belongs in `config/apps/<profile>/`.
2. **Generation is local-only.** Never add a fetch or generation step to CI; never remove `assertLocalOnly()` from a local-only script.
3. **Secrets.** Never read `.env` or `runtime/**`. Never hard-code tokens, credentials, OTPs or real personal data. Refer to variables by name.
4. **No requirement → no business assertion.** Behaviour the BRD doesn't describe gets contract-only tests (status, schema, auth), and is reported as a gap.
5. **BRD vs spec conflict:** don't pick a side. Write to the BRD, mark the test `test.fixme(true, 'conflict: …')`, and report the conflict.
6. **Never weaken an assertion to make a test pass.**
7. **Do not run tests against an environment unless asked.**

## Definition of done

```
npm run verify   # typecheck + validate:tests (IDs, folders, roles, endpoints; loads every spec)
```
