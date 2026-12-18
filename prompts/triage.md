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
   - **Environment / data:** rate limit, outage, mailbox, leftover data, session. Say what to do;
     no code change, unless the test itself causes it (e.g. too many requests: spread them out).
   - **Cannot tell:** say what is missing and which question to ask the API team.
5. For *not a bug* verdicts, only check the rule did not hide a real problem (e.g. a 401 that
   comes from a changed auth rule rather than an expired session).

## 3. Skipped tests

Per reason group from the triage: is the skip still needed? Missing settings: name the variables
and what they are for (`docs/6-configuration.md`). `test.fixme` conflicts: list them with the BRD
section and the spec location, as questions for the BRD owner. A test that skips because data is
missing that the API could create: say so, it should create the data itself (CLAUDE.md).

## 4. Report (in chat)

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
