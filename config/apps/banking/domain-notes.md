# Domain notes: Retail Banking (example profile)

Injected into every generation prompt as `{{DOMAIN_NOTES}}`. Keep it short and factual.
Only state rules the BRD or API team has confirmed. Mark anything else **(assumption)**.

## Glossary
- **Minor units**: amounts as integers in the smallest currency unit (e.g. 1050 = 10.50). Never use floats.
- **Fresh token**: a short-lived token required by sensitive operations (see `sensitiveEndpoints`).

## Invariants every money-moving test must respect
- Money is conserved: the source debit equals the destination credit plus any fee the BRD defines.
- A failed or rejected transfer leaves no partial debit.
- Money-moving POSTs send an idempotency key when the API supports one. Replaying it gives the same result; the same key with a different payload is rejected.

## Confirmed by the API team (these override the BRD where they differ)
- **Access token lifetime is 24 hours** (confirmed 2026-12-16). BRD 2.8.4 still says 10 minutes; the BRD is outdated. Do not write tests that expect a 10-minute expiry. A test may check that `accessTokenExpiresAt` is in the future.
- **OTP challenge rules** are on separate BRD pages (3.3.2.2 non-secret config, 3.5.1.2 Verify Login MFA): an OTP challenge lives 600 s (then `401 / 1005`); 5 wrong codes per challenge, counted across resends: wrong codes while attempts remain are `401 / 1004`, the one that uses up the last attempt is `403 / 1006`, and later attempts must fail. Wrong OTPs never count toward the account lock (only wrong passwords do).
- **Lockout is 3 wrong passwords in 15 min, 30 min lock** (2.8.2, 3.5.1.1 "now 3 (was 5)"). The config page 3.3.2.2 still lists `IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS = 5` and `IDENTITY_ACCESS_TOKEN_TTL_MINUTES = 10`; both are outdated there.

## Sensitive data
- Never log or assert full account numbers, card PANs, CVV, PINs, OTPs or national IDs.

## Typical business flows (candidates for E2E chains)
- login -> create account -> deposit -> transfer -> check balance -> statement
- login -> apply for loan -> approve -> disburse -> repay -> check schedule
- login -> issue card -> activate -> set PIN -> block card
