# Triage failed and skipped tests

The triage reporter (every run) and `npm run triage` give each failure a rule-based verdict:
*likely bug*, *needs review* or *not a bug*, and a reason and fix for each skip. This procedure is
the second opinion: confirm or correct each verdict against the spec, the BRD and the test code,
and write the bug reports. CLAUDE.md's rules apply. Do not run tests against an environment
unless the user asks (a re-run of one failed test, when asked, is fine).

## 1. Read the run

```
npm run triage            # from reports/results.json; writes reports/triage.md
```

Read `reports/triage.md`. If the user named tests or a module, take only those.

## 2. Per failed test (likely bug and needs review first)

1. Read the test (file:line in the triage) and its helpers: what was sent, what was expected, why.
2. Read what the API answered (the error block: request, status, app code, message).
3. Check the expectation's source:
   - the BRD section in its `requirement` annotation (`data/brd/`, via `index.json`), and the
     domain notes (confirmed facts override the BRD);
   - the current spec (`data/swagger/current.json`): the endpoint's parameters, fields, documented
     responses and codes. `npm run sync -- --offline` shows whether the spec changed since the test
     was written (the plan lists the endpoint as changed).
4. Decide, and say why in one or two sentences:
   - **Bug in the API:** the BRD (or spec) clearly says X, the API does Y, and the test sent a valid
     request for that case. Write a bug report (below).
   - **Test is wrong / out of date:** the test's data, header, role or expectation does not match
     the current spec and BRD (e.g. a field became required). Fix the test with the update rules
     (`prompts/update.md` section 3). Never weaken an assertion to make it pass.
   - **BRD vs spec conflict:** the API follows the spec, the BRD says otherwise. Do not pick a side:
     `test.fixme(true, 'conflict: ...')` and report it.
   - **Environment / data:** rate limit, API unreachable (network error), mailbox, leftover data,
     session. Not a 5xx: a 502/503/504 answer is a bug in the API like any 5xx. Say what to do;
     no code change, unless the test itself causes it (e.g. too many requests: spread them out).
   - **Cannot tell:** say what is missing and which question to ask the API team.
5. For *not a bug* verdicts, only check the rule did not hide a real problem (e.g. a 401 that
   comes from a changed auth rule rather than an expired session).

## 3. Skipped tests

Per reason group from the triage: is the skip still needed? Missing settings: name the variables
and what they are for (`docs/6-configuration.md`). `test.fixme` conflicts: list them with the BRD
section and the spec location, as questions for the BRD owner. A test that skips because data is
missing that the API could create: say so, it should create the data itself (CLAUDE.md).

## 4. Jira

Every likely-bug / needs-review failure and every BRD vs spec conflict has a **Jira label** in
`reports/triage.md` (`apitest-<hash>`). It identifies the problem; the automatic raising
(`JIRA_AUTO_RAISE`, `npm run jira:raise`) uses the same label, so an issue is never raised twice.

Use the **Atlassian MCP** tools when they are available (otherwise `npm run jira:raise`, which the
user approves). For each failure you confirmed as a bug or conflict, or that still needs review:

1. Search the project (`JIRA_PROJECT_KEY`, ask the user if you don't know it) with JQL
   `labels = "<label>" AND resolution = Unresolved`.
2. Found: add a comment with your finding (bug confirmed / why it needs the API team / test fixed),
   don't create another issue.
3. Not found: create one, issue type Bug unless the user says otherwise, labels `api-test-auto`,
   `<label>`, `verdict-<likely-bug|needs-review|conflict>`, `module-<module>`; summary
   `[API test] <ID> <Likely bug|Needs review|BRD vs spec conflict>: <what>`, description = the bug
   report from section 5 below.
4. Failures you found to be a **test** problem or **environment**: no issue. If the automatic
   raising already created one, comment why it is not an API bug and suggest closing it; do not
   close or transition it yourself.
5. Failures marked **held for you** in `reports/triage.md` (timeout, slow answer, record not found:
   "re-run first"): never raise them on your own. List them separately, say a re-run comes first,
   and raise one only when the user explicitly decides to (MCP as above, or
   `npm run jira:raise -- --test <ID>`).

Ask the user before creating issues unless their prompt already asked you to raise them. Never put
tokens, passwords, OTPs or personal data in an issue.

## 5. Report (in chat)

1. A table: test ID, verdict (bug / test fix / conflict / environment / unclear), one-line reason.
2. Bug reports, one per bug, ready to paste into a ticket:
   ```
   Title:    <METHOD /path>: <what is wrong, in a few words>
   Expected: <what the BRD/spec says> (BRD <section> / spec <location>)
   Actual:   <status / appCode / message, the field and value>
   Request:  <method, path, the relevant body fields; no tokens, passwords or OTPs>
   traceId:  <from the response>
   Test:     <ID> (<file:line>)
   ```
3. Tests changed (IDs, what and why), after `npm run verify`.
4. Skips: what the user can do, grouped.
5. Questions for the API team.
