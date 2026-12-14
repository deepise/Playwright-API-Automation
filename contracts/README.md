# contracts/

Committed OpenAPI baseline the suite is written against. Created by `npm run spec:fetch && npm run spec:accept`.

| File | What |
|---|---|
| `openapi.snapshot.json` | Accepted copy of the live spec (raw, with `$ref`s) |
| `openapi.snapshot.meta.json` | URL, fetch time, sha256, version |
| `endpoint-index.json` | Normalized, flattened view: one entry per `METHOD /path`. **Claude Code reads this, not the raw spec.** |

The live spec is fetched into `.cache/openapi/` (git-ignored). Drift = live vs this baseline (`npm run spec:diff`).
Only update the baseline (`spec:accept`) in the same PR that updates the affected tests.
