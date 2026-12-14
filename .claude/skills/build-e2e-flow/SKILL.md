---
name: build-e2e-flow
description: Build a chained end-to-end flow spec (setup → steps → compensation/invariants → injected-failure variants) from a list of business steps.
argument-hint: <flow-name> <module> [child page id to focus on] -- <step 1> → <step 2> → ...
disable-model-invocation: true
---

Build chained E2E flow: $ARGUMENTS

**1. Swagger** — `npm run spec:fetch`. Map each business step to exactly one operation; show each with
   `npm run spec:endpoint -- "<METHOD /path>" --live`. If a step has no operation (e.g. no reversal
   endpoint for compensation), stop and ask instead of guessing.

**2. BRD** — run `fetch-brd` for the module (whole page tree). Collect requirement IDs for each step from
   whichever child pages describe it, plus any rollback/atomicity/limit rules (these become invariants
   and failure variants).

**3. Design (show it in your summary before the code)** — table: step → endpoint → requirement IDs →
   compensation (endpoint or "n/a: read-only") → resolveOutcome (yes for non-idempotent POSTs that can
   time out). List invariants (always include "nothing created by the flow remains after rollback" and
   "state restored to baseline after rollback", plus any rule from active domain packs).

**4. Generate** `tests/e2e/<flow-name>.flow.spec.ts` from `templates/e2e-flow.spec.template.ts`:
   - a typed `Ctx`, one `Flow` builder function shared by all variants
   - synthetic data via factories; seeded pool only for entities the API can't create (tag `seeded`)
   - `cleanup.add` right after every create
   - variant 1: happy path (`suites: ['regression','nightly']`, `critical`, `destructive`, `slow`)
   - one injected-failure variant per state-changing step, using `insertBefore`/`replace` and
     `run({ expectFailureAt, expectedError })`, asserting `failed-as-expected` and the BRD error code
   - `trace.endpoint` lists every endpoint in call order; `trace.req` lists every requirement proven

**5. Verify** — `npm run typecheck && npm run trace:check && npx playwright test --list --project=e2e`.

**6. Summarise** (CLAUDE.md shape) including the design table.
