---
name: sync-tests
description: After a deployment changed the API spec in both ways, generate tests for the added endpoints AND update the tests of changed or removed endpoints, across every affected module, from the sync plan (.gen/sync/PLAN.md) written by npm run sync. Use when the user pastes a /sync-tests prompt from npm run sync, or asks to bring all tests in line with the latest spec.
argument-hint: [plan text from npm run sync]
---

Apply the sync plan: $ARGUMENTS

Follow `prompts/sync.md` exactly, from section 0 to section 3 (report), for every module in
`.gen/sync/PLAN.md`. Read it now; do not work from memory of it. If there is no plan, run
`npm run sync` first.
