# Conventions

Enforced or checked by `npm run trace:check` and `npm run trace:reconcile`. Values in *italics* come
from `config/project.config.ts` and differ per application.

## 1. Files

| Kind | Path | Example |
|---|---|---|
| Single-endpoint spec | `tests/api/<domain>/<operation-id-kebab>.spec.ts` | `tests/api/payments/create-transfer.spec.ts` |
| Chained flow | `tests/e2e/<flow-name-kebab>.flow.spec.ts` | `tests/e2e/account-lifecycle.flow.spec.ts` |
| Client | `src/app/clients/<domain>/<domain>.client.ts` | `PaymentsClient.createTransfer()` |
| Request builders | `src/app/data/<domain>.factory.ts` | |
| BRD page snapshot | `requirements/brd/<module>/<pageId>.md` | one file per Confluence page, flat |
| BRD tree | `requirements/brd/<module>/_tree.json` | parent/child hierarchy, skipped pages |
| Requirement set | `requirements/<module>/<pageId>.requirements.json` | one per page |
| Mapping | `traceability/<module>.map.yaml` | |

One spec file per OpenAPI operation. `describe` = the endpoint key; sections follow the template order:
positive → negative → boundary → schema → auth → idempotency.

## 2. Test titles

```
[<REQ-ID>] <METHOD> <path-template> › <type> › <behaviour in plain English>
[BRD-PAY-003] POST /transfers › negative › rejects zero amount
[BRD-PAY-001] FLOW › e2e › full account lifecycle preserves balances
```

## 3. trace() — traceability + tags

```ts
test('[BRD-PAY-001] POST /transfers › positive › moves funds', trace({
  req: 'BRD-PAY-001',                    // or an array; explicit or derived (DRV-...) IDs
  endpoint: 'POST /transfers',           // e2e: ordered array of every endpoint touched
  type: 'positive',
  suites: ['smoke', 'regression'],
  domain: 'payments',                    // one of project.config tags.domains
  modifiers: ['critical', 'destructive'],
}), async ({ api, cleanup }) => { ... });
```
Values must be **literals** (the scanner is static). `trace()` also validates at runtime, so a spec
with an unknown tag fails to load. Tags + annotations become Allure labels (`requirement`, `endpoint`),
features (domain) and stories (endpoint); the epic is `<appName> · <env>`.

## 4. Tags

| Group | Default values | Rule |
|---|---|---|
| Type (exactly one) | `@positive @negative @boundary @schema @auth @e2e @idempotency @concurrency` | |
| Suite (≥ one) | `@smoke` | fast, safe, ≤ 2 per endpoint; every PR |
| | `@regression` | everything stable; nightly |
| | `@nightly` | slow flows; nightly only |
| Domain (exactly one) | *tags.domains* (currently accounts, customers, payments, cards, loans, beneficiaries, statements, auth) | |
| Modifiers | `@critical` | business-critical — failures page someone |
| | `@destructive` | creates/mutates state; auto-skipped where `env.safety.allowDestructive=false` |
| | `@seeded` | uses the seeded pool; limited by pool size per worker |
| | `@slow` | > 30 s |
| | `@quarantine` | known BRD↔spec conflict or flaky; excluded from the nightly gate |
| | `@drift` | flagged by `/review-drift`, awaiting regeneration |

All four groups can be changed per application in *tags*. Run subsets:
`npx playwright test --grep "@payments" --grep-invert "@quarantine"`;
AND = `--grep "(?=.*@payments)(?=.*@negative)"`.

## 5. BRDs in Confluence — page trees

- A module's BRD is a **parent page with child pages** (any depth, folders allowed), referenced by
  **numeric page ID** in `traceability/<module>.map.yaml › brd.roots`. Options per root:
  `includeDescendants`, `maxDepth`, `excludePageIds`; extra standalone pages under `brd.pages`.
- Every page is snapshotted separately (flat files by page ID, so page moves don't break anything); the
  hierarchy lives in `_tree.json`. Children whose title matches *brd.ignorePageTitlePatterns*
  (archive, change log, drafts…) are recorded as skipped.
- Each requirement records its `pageId` and `pagePath` (e.g. `Payments BRD > Funds Transfer`), shown in
  reconciliation reports so BA questions point at the right page.
- A parent page that only holds an overview yields no requirements and no warning.
- `brd:ingest` reports per-page deltas, explicit IDs duplicated across pages, snapshots of pages that left
  the tree (stale), and tree pages without a snapshot.

## 6. Requirement IDs

- **Explicit** (from the BRD): patterns in *brd.idPatterns* (currently `BRD-PAY-001`, `FR-12`, `BR-004`, …).
- **Derived** (no ID in the BRD): `DRV-<pageId>-<section-slug>-<n>` — unique across the tree because it
  includes the child page ID; stable unless that section is renamed or items reordered. `REQ_CHANGED`
  (content hash) catches wording edits either way.
- **Contract-only**: spec behaviour the BRD doesn't describe → list under `schemaOnly` in the map, trace
  tests to the module's closest functional requirement, test only status/schema/auth, report the gap.

## 7. Requests and data

- Tests call `api.<domain>.<operationId>()` only. Clients never assert.
- Errors are asserted with `toBeApiError(status, code?, field?)` — the envelope shape is *errorEnvelope*.
- Non-idempotent requests (POST/PATCH) are **never retried without an idempotency key**; with one, retries
  are safe. Send a key on state-creating POSTs whenever the API supports it.
- Synthetic data by default: builders + `cleanup.add()` on the next line; prefix `ATF` on every entity.
- Seeded data (hybrid) only for entities the API can't create; lease with `pool.lease(kind, traits)`, tag
  `@seeded`, restore any state you change.
- Never assert volatile values (timestamps, generated IDs) except their format.
- Domain packs add rules on top (banking: integer minor-unit money, conservation checks — see
  `src/packs/banking/RULES.md`).

## 8. Flows (partial-failure safety)

- Every state-changing step has `compensate()`; non-idempotent POSTs that can time out have
  `resolveOutcome()` (query by idempotency key / reference) so a request that *was* applied is still rolled back.
- Invariants are evaluated after each step, at the end, and **after compensation** — always include
  "nothing created by the flow remains / state restored to baseline after rollback".
- Each risky step gets an injected-failure variant (`insertBefore` / `replace` + `expectFailureAt`).
- A flow that fails and can't be compensated reports `SYSTEM MAY BE INCONSISTENT` and attaches a
  `flow-report-*.json` — investigate before re-running.
