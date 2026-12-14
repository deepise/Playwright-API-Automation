# CI and scheduling

GitHub Actions is the primary CI. Equivalent pipelines for **Jenkins**, **Azure DevOps** and **GitLab** live in
`ci/` and mirror the same stages, so another project can lift them directly.

## Pipelines

| Workflow | Trigger | What runs | Blocking? |
|---|---|---|---|
| `api-tests.yml` › static | every PR / push / schedule | `typecheck`, `trace:check`, 15 offline self-tests | yes |
| `api-tests.yml` › contract-drift | PR, push, nightly | `spec:diff --fetch --fail-on=breaking` | PR: warn only · nightly: fails |
| `api-tests.yml` › api-tests | PR → `@smoke` (api project) · push to main → `@smoke\|@critical` · nightly → `@regression\|@nightly` minus `@quarantine` · manual → any `grep` | Playwright against **dev** | yes |
| `api-tests.yml` › publish-allure | nightly | Allure report → GitHub Pages (with trend history) | — |
| `claude-test-maintenance.yml` | daily schedule · `repository_dispatch: api-spec-changed` · manual | refresh BRD page trees (REST) → spec drift → **Claude Code** runs `/regen-module` per drifted module + `/review-drift` → opens a PR labelled `claude-generated` | never merges itself |

### "On PR completion" in the API service repo
Add this to the **API service** repository so a merged API PR triggers test maintenance here:

```yaml
# .github/workflows/notify-api-tests.yml  (in the API service repo)
on: { pull_request: { types: [closed], branches: [main] } }
jobs:
  notify:
    if: github.event.pull_request.merged == true
    runs-on: ubuntu-latest
    steps:
      - run: |
          gh api repos/<org>/<tests-repo>/dispatches -f event_type=api-spec-changed \
            -F client_payload[pr]=${{ github.event.pull_request.number }}
        env: { GH_TOKEN: '${{ secrets.API_TESTS_DISPATCH_TOKEN }}' }   # fine-grained PAT: contents:write on the tests repo
```
Allow for deploy lag: the dev environment must serve the new spec before the drift job fetches it. If
deployment is asynchronous, send the dispatch from the deploy pipeline instead of on merge.

## Runner & network
Dev APIs are usually internal. Set repository variable `TEST_RUNNER` to a self-hosted runner label with
network access (e.g. `dev-network`); the static job always uses GitHub-hosted runners.

## Configuration
GitHub **Environment `dev`** →
- *Variables*: `API_BASE_URL`, `OPENAPI_URL`, `OAUTH_TOKEN_URL`, `SEEDED_POOL_FILE`, `CONFLUENCE_BASE_URL`, `ALLURE_PAGES_URL`, `TEST_RUNNER`
- *Secrets*: `OAUTH_CLIENT_ID/SECRET`, `OAUTH_USER_CLIENT_ID/SECRET`, `TEST_USER_*_USERNAME/PASSWORD`,
  `OPENAPI_AUTH_HEADER` (if the spec URL is protected), `CONFLUENCE_EMAIL`, `CONFLUENCE_API_TOKEN`, `ANTHROPIC_API_KEY`

To add QA/UAT later: add `config/environments/qa.ts`, a GitHub Environment `qa` with its own secrets, and the
option in the `env` input. Gate `@destructive` with `safety.allowDestructive: false` on shared envs.

## Where results land

| Output | Location | Retention |
|---|---|---|
| Allure report (steps, every request/response PII-masked, requirement/endpoint labels) | artifact `reports-<run>` → `allure-report/`; nightly also on **GitHub Pages** | 30 days / latest |
| Playwright HTML report | artifact → `html/` | 30 days |
| JUnit XML | artifact → `junit/` (also consumed by Jenkins/Azure/GitLab test tabs) | 30 days |
| Pass/fail summary + traceability headline | GitHub **job summary** | with the run |
| Spec drift report | artifact `spec-diff` + job summary | 30 days |
| BRD↔spec reconciliation, traceability matrix (CSV/MD) | `reports/reconciliation/`, `reports/traceability/` in the artifact | 30 days |
| Claude-proposed test changes | a **PR** (`claude/test-maintenance-<run>`) with reviewer checklist | until merged |

## Review gate for Claude-generated PRs
1. Read the drift report and reconciliation report attached to the run.
2. Check no assertion was weakened without a cited requirement or spec change.
3. Route `needs-clarification` / `@quarantine` items to the BA or API team.
4. After approval, on the PR branch: `npm run spec:fetch && npm run spec:accept`, commit `contracts/`, merge.
   Tests and the new baseline then land together.
