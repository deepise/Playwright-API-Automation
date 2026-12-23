# CLAUDE.md: API test framework

Domain-agnostic API test framework. Claude **generates and updates** Playwright `.spec.ts` API tests locally; CI **only executes** them.

> All 5 phases are done. CI: `.github/workflows/api-tests.yml` (push / PR / manual) and `api-tests-scheduled.yml` (hours from the `SCHEDULE_TIMES_IST` variable); `docs/9-ci.md`. CI never fetches or generates.

## Generating and updating tests

After a deployment the user runs `npm run sync`: it fetches the spec and the BRD, compares the spec with the previous one, writes `.gen/sync/PLAN.md` and prints a prompt naming the skill to use. A prompt that mentions `.gen/sync/PLAN.md` is applied for every module in the plan.

| Request | Procedure (read it, follow it step by step) |
|---|---|
| `/setup-tests` prompt, or "generate tests for all modules without tests" (first time) | `prompts/setup.md` (skill `/setup-tests`) |
| `/sync-tests` prompt: endpoints added **and** changed/removed | `prompts/sync.md` (skill `/sync-tests`) |
| `/generate-tests` prompt from sync (added only), or "generate tests for `<module>`" (some endpoints, `--uncovered`) | plan: `prompts/sync.md`; module: `prompts/generate.md` (skill `/generate-tests`) |
| `/update-tests` prompt from sync (changed/removed only), or "update tests for `<module>`" | plan: `prompts/sync.md`; module: `prompts/update.md` (skill `/update-tests`) |

"Why did tests fail / were skipped?", `/triage-failures`: `prompts/triage.md` (verdicts from `npm run triage` / `reports/triage.md`, rules in `src/runner/triage.ts`). Jira: by default (`JIRA_AUTO_RAISE=suggest`) a run only lists possible bugs; the user verifies and raises them (`npm run jira:raise -- --test <ID>`, CI workflow `jira-raise.yml`); `on` raises by itself (`src/runner/jira-raise.ts`, label `apitest-<hash>` per problem); in a session use the Atlassian MCP with the same label (search before creating), and ask before creating issues.

Endpoints no module owns yet are placed through the profile (`modules:suggest` → `modules:apply` → `npm run sync -- --offline`), never by just writing a spec into a folder.

`npm run generate -- <module>` / `npm run update -- <module>` only write a brief to `.gen/<module>/` (endpoints, fields, documented app codes, ranked BRD pages, existing tests, next IDs); Claude writes the specs. Finish with `npm run verify`, then `--done` to record it in `tests/generation-state.json`.

## Tests

- TypeScript specs only: `tests/api/<module>/*.spec.ts` (positive/negative), `tests/e2e/<module>/*.spec.ts` (flows). One `test()` per case. `docs/3-writing-tests.md` shows the shape; `tests/api/auth/*.spec.ts` are worked examples. User docs live in `docs/` (keep them in step when behaviour changes).
- Import from the fixtures file (`import { test, expect, random, requireEnv, requirement } from '../../fixtures'`), never from `@playwright/test`. Use the `api`, `as`, `user`, `mail`, `otp`, `auth` fixtures; never build URLs, headers or tokens by hand.
- Title starts with a unique ID (`<MODULE>-API-001`, `<MODULE>-E2E-001`); IDs are never reused or renumbered. Tag the type (`@positive`/`@negative`/`@e2e`) plus `@smoke`/`@regression`/`@security`/`@destructive` (changes server state)/`@slow` (long waits; only in `test:scheduled`) as fitting. Put BRD refs in `annotation: requirement('BRD 2.8.x')`. One `test.describe('METHOD /path', …)` per endpoint.
- Never put auth endpoints, tokens or OTPs in `.env` or code. Login and step-up are flows in `config/apps/<profile>/auth.flows.ts`, named in the profile's `auth`.
- Leave `auth` at its default (`'auto'`: session, or recent MFA for `sensitiveEndpoints`). Set it only for auth negatives (`'none'`, `'invalid'`, `{ token }`).
- Role-based app: a spec runs as one role, `test.use({ role: '<key>' })` (from the profile's `roles.list`; omitted = `roles.default`). Pick the role the BRD says performs the action. Use `user.username`/`user.password`, never env credential names. No role-permission (403 matrix) tests unless asked.
- Tests that would lock a user use a dedicated user via `requireEnv('LOCKOUT_USERNAME', …)` (3 wrong passwords = 30 min lock). Never send a wrong password for a role user.
- Error responses: assert status and the API's code, `await expect(res).toHaveStatus(400)` + `toHaveAppCode('0001')`, not just the status.
- Every error response is checked with `await expect(res).toNotLeak([...])` (stack traces always; add the password / OTP that was sent).
- A request that sends an OTP mail (login, resend, step-up challenge) goes through `otp.read(() => api.post(...))`, even if the code is unused; otherwise the late mail could be taken by the next test.
- `tests/fixtures.ts`, `tests/_setup/*` and `src/runner/*` are generic: no per-module code there.
- A test creates what it needs (records, states, a second user) by chaining API calls and cleans it up; it never skips because the environment may lack it. Users: `config/apps/<profile>/test-users.ts` with the `mail` fixture. Another role in the same flow or in a clean-up hook: `as('<role>')`.
- Skips, only for what the API cannot create: `test.skip(true, 'reason')` inside the test. BRD vs spec conflict: `test.fixme(true, 'conflict: …')`.

## Sources (local only)

| Source | Command | Output |
|---|---|---|
| OpenAPI spec | `npm run fetch:swagger` | `data/swagger/current.json`, `previous.json`, `diff-<ts>.json`; `state.json › latestDiff` |
| BRD (Confluence tree) | `npm run fetch:brd` | `data/brd/<slug>.md` + `index.json` (`byModule` = module → page IDs) |

Always fetch fresh before generating; never work from memory. Find an endpoint's BRD pages in its generation brief (ranked) or via `data/brd/index.json › byModule`, not by guessing file names. Don't edit files under `data/` by hand.

## Where things live

| What | Where |
|---|---|
| Env (validated per group, never read `.env` itself) | `config/env.ts`, `.env.example` |
| App under test: modules, swagger/BRD mapping, roles, sensitive endpoints | `config/apps/<APP_PROFILE>/app.profile.ts` |
| Login / step-up flows (TypeScript) | `config/apps/<APP_PROFILE>/auth.flows.ts` |
| Users a test creates itself (invite, activate, deactivate) | `config/apps/<APP_PROFILE>/test-users.ts` |
| Test fixtures, `expect` matchers | `src/runner/fixtures.ts`, `src/runner/matchers.ts` (re-exported by `tests/fixtures.ts`) |
| Domain notes (API conventions, confirmed facts that override the BRD), test-data rules | `config/apps/<APP_PROFILE>/domain-notes.md`, `test-data.rules.json` |
| Generation procedure, spec shapes | `prompts/generate.md`, `prompts/update.md`, `templates/*.spec.ts.tmpl` |
| Execution logs (`getLogger('<Class>')`, redacted; never log secrets yourself) | `logs/Execution-<dd-MM-yyyy>.log` (per CI run on CI), `src/core/log/` |
| Generation briefs (local, gitignored) / what was generated | `.gen/<module>/` / `tests/generation-state.json` |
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
