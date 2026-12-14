# Banking pack — extra rules for Claude Code

Imported by CLAUDE.md while `banking` is listed in `config/project.config.ts › packs`.
These apply **on top of** the generic rules.

1. **Money:** integer minor units via `src/packs/banking/money.ts` (`money()`, `toApi()`, `fromApi()`); never
   JS floats. Set `API_MONEY_ENCODING` in that file once from the spec (decimal string / number / minor int).
   Amounts in tests ≤ `bankingSettings(env).maxTransferMinorUnits`; currency from `bankingSettings(env).currency`.
2. **Idempotency is mandatory** for every money-moving POST (transfers, payments, reversals, top-ups).
   Every such endpoint gets an idempotency section: replay → same result; same key + different payload → 409/422.
3. **Money-moving flows** must have, at minimum:
   - `resolveOutcome()` on every money-moving step (query by idempotency key);
   - a `compensate()` that uses the business reversal endpoint, never a direct balance edit;
   - invariants: money conservation across all involved accounts (`expectConserved`), and
     "source restored to baseline after rollback";
   - an injected-failure variant per money-moving step (closed/frozen destination, limit exceeded,
     insufficient funds), asserting no partial debit remains.
4. **Balances:** assert exact deltas with `expectBalanceDelta`; include fees only when the BRD defines them.
5. **Sensitive data:** never log or assert full account numbers, card PANs, CVV, PINs, OTPs or national IDs;
   every error-path test includes `toNotLeakSensitiveData()`.
6. **Authorization:** every endpoint that acts on an account gets a "cannot act on another customer's
   account" test (403/404 per BRD) using a seeded account tagged `not-owned-by-<persona>`.
7. Reference examples: `src/packs/banking/examples/` (transfer endpoint, account-lifecycle flow).
