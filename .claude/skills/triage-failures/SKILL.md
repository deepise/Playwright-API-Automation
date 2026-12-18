---
name: triage-failures
description: Analyse failed and skipped Playwright tests from the last run - decide per failure whether it is a bug in the API, an out-of-date test, a BRD vs spec conflict or an environment/data problem, by checking the test against the spec and the BRD; explain each skip and its fix; write bug reports and raise or update them in Jira (Atlassian MCP, same label as the automatic raising, never duplicated). Use when the user asks why tests failed or were skipped, whether a failure is a bug, or types /triage-failures.
argument-hint: [<test ID or module>...]
---

Triage the last test run: $ARGUMENTS

Follow `prompts/triage.md` exactly, from section 1 to section 5 (report). Read it now; do not work
from memory of it. If the arguments name tests or modules, do only those.
