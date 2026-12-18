# Update tests after a spec change

You are updating a module's existing Playwright specs to a new version of the API spec. Only tests
for endpoints the spec diff touches may change. CLAUDE.md's rules always apply; new tests follow
`prompts/generate.md` (sections 3–4).

Input: a module key, or none (then list the affected modules and ask which to do, or do them one by
one if the user said "all").

## 1. Refresh and build the update brief

```
npm run fetch:swagger          # writes data/swagger/diff-<ts>.json when the spec changed
npm run fetch:brd
npm run update                 # modules with spec changes not yet applied
npm run update -- <module>     # .gen/<module>/UPDATE.md + briefs of added/changed endpoints
```

`UPDATE.md` lists, per endpoint: ADDED / CHANGED / REMOVED, every change (area, field, from → to,
breaking or not) across all diffs not yet applied, and the tests that touch it.

## 2. Read

The domain notes, `UPDATE.md`, the endpoint briefs in `.gen/<module>/endpoints/`, the BRD pages
listed there (BRD pages may have changed too: re-read the endpoint's own API page), and every test
listed under "Tests touching it".

## 3. Apply, per endpoint

- **REMOVED:** delete the tests whose only endpoint is the removed one (their IDs are retired, never
  reused). Tests that also use other endpoints (E2E flows): rework the step if the BRD gives a
  replacement, else `test.fixme(true, 'endpoint removed from the spec: <endpoint>')` and report.
  A path-parameter rename shows as CHANGED with "Previously ...": just update the path.
- **CHANGED:** for each change, update what it affects:
  - request field added and required → add it to every valid body; add a "missing <field>" case if
    the BRD gives it a rule;
  - request field removed → remove it from bodies; a test that checked its validation is deleted;
  - constraint / enum / format changed → update the boundary and validation tests to the new rule;
  - response field added / removed / renamed / type changed → update the assertions that read it;
  - status / app code added → add the case if it can be triggered (generate rules); removed → delete
    or rework the test that expected it;
  - security changed → update the auth tests.
  When the new spec contradicts the BRD, the BRD-vs-spec rule applies: test to the BRD,
  `test.fixme(true, 'conflict: ...')`, report.
- **ADDED:** generate its tests as in `prompts/generate.md` (next free IDs from the brief).

Do not touch tests for endpoints not in `UPDATE.md`, and never weaken an assertion so that it passes
against the new spec: if the BRD still requires the old behaviour, that is a conflict, not an update.

## 4. Verify and record

```
npm run verify
npm run update -- <module> --done
```

Do not run the tests against an environment unless the user asks.

## 5. Report (in chat)

Per endpoint: what changed in the spec, which tests were changed / added / deleted (IDs), conflicts
(`test.fixme`) with BRD section and spec location, and anything left for the user (data, questions
for the API team).
