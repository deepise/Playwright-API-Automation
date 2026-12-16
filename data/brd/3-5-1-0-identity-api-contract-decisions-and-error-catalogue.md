---
pageId: "105742340"
title: "3.5.1.0. Identity API Contract Decisions and Error Catalogue"
spaceKey: "MIDAS"
version: 21
lastModified: "2026-12-06T04:31:08.333Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105742340/3.5.1.0.+Identity+API+Contract+Decisions+and+Error+Catalogue"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.0. Identity API Contract Decisions and Error Catalogue

**Table of Contents**

This page records the approved Identity API contract decisions and stable error allocations for all Identity HTTP specifications and internal contracts I1/I2. These rules supersede conflicting older examples in related Identity documentation. Implementation must apply the required migrations, constants, configuration, ports and notification templates; publication does not mean those changes have already shipped.

> **Info**
>
> **Amendment** 2026-12-06

Approved on 2026-10-10

> **Note**
>
> **Amendment 2026-11-23, PO-approved: activate on accept, and activation MFA retired** (docs/decisions/2026-11-23-activate-on-accept.md and docs/decisions/2026-11-23-retire-activation-mfa.md; Jira IB-3). For the invitation path this amends the activation decisions (D2 and D3): Accept Invitation (3.5.1.13) now sets the password and activates the account in the same transaction, and no longer issues a challenge or queues an `ACTIVATION_OTP` email. Because no account can be left `REGISTERED` (the PO confirmed none exists), nothing issues the D3 activation challenge any more: Verify Activation MFA (3.5.1.14) and Resend Activation MFA (3.5.1.15) are retired and answer `404`, and Login has no activation continuation (`nextStep` is always `VERIFY_LOGIN_MFA`; a `REGISTERED` account would get the generic 401 / 1001). **Error codes 1046 to 1053 are retired** (historical, reserved, never returned, never reused). D2 stands: no session, token or cookie is issued, and the next step after Accept is Login with Login MFA. Accept answers `{ invitationAccepted: true, activated: true, loginRequired: true, nextStep: 'LOGIN' }`; its refusals keep the generic codes 1040 and 1045. No error code, audit event type, schema or configuration is added.

## 2026-10-14 reconciliation: public APIs and frontend discovery

| Decision | Current contract / evidence |
| --- | --- |
| Implementation evidence | Claude reports feat/identity-public-apis @439055b; no independent repository/CI verification by documentation update. |
| Browser policy | Trusted Origin/Referer applies to Login, Login MFA verify/resend, Refresh, Forgot, Verify Reset and Reset; 403/0005. Bearer-only routes such as Logout do not acquire unconditional Origin requirements. |
| Shared security gate | Database per-user security gate, reported SQL application lock acquired first in transaction before row locks, retained through commit; re-read state after acquisition. Same gate spans all participating paths. Expected timeout maps to owning route unavailable code; unexpected errors are not indiscriminately remapped. |
| Retry-After | Every reachable 429 includes rounded-up whole seconds from actual safe remaining wait, minimum1; never JSON retryAfterSeconds. |
| Recovery policy | ACTIVE + usable credential; must-change and temporary failed-password lockout recoverable. No administrative/security hold bypass; INVITED/REGISTERED/inactive/suspended/deactivated/ambiguous lifecycle LOCKED ineligible. |
| Reset attempts | Only usable Reset policy/history refusals count; fifth FAILED. Verify, unknown/terminal tokens, DTO mismatch and dependency/concurrency errors never increment. |
| Durable delivery | Caller UOW atomically persists encrypted Notifications work with Identity state. Dispatch only after commit; job recovers. Supersession/password change/reset withdraw pending secret messages. Provider-accepted messages cannot be recalled; token/OTP authority still invalidated. |
| Refresh | No idle renewal; I1 in rotation UOW; sign before commit; routine rotation telemetry only. Strict reuse behavior retained. |
| Timing floor | Reported minimum750ms Forgot response floor is not proof of enumeration resistance. Measure distributions and account-dependent failure paths before release. |
| Frontend additions | Identity24 List Invitations;25 Get Invitation;26 Password Policy;27 protected Identity Configuration. Authorization28 Assignable Roles. User Management1 directory/2 eligible managers. Newly specified, not claimed implemented. |
| Send integration | Optional reportingManagerUserId required by trusted position policy; User Management validates/persists its own context via transaction-aware port. Tenant context only in Authorization scopes. |
| Bounds and errors | 20 assignments and20 scopes per assignment. Identity invite dependency503/1056 preserved; Authorization endpoints503/2020. Discovery codes 1074–1077 and User Management 3010–3012 are approved as specified in the dated reconciliation below. Claude reports collision-free repository registration; documentation publication does not independently verify code or CI. |
| Sales PLATFORM | Initial scope shape does not waive hierarchy/ownership/delegation; no allow-all placeholder. |
| D3 dependency | Broad pending activation invalidation is interim; context\_id/credential\_version/challenge\_group\_id and verifier checks remain release dependencies. |

List User Invitations [[3.5.1.24. List User Invitations API Specification]]

Get Password Policy [[3.5.1.26. Get Password Policy API Specification]]

Reporting-manager selector [[3.5.3.2. List Eligible Reporting Managers API Specification]]

## Agreed decisions carried forward

| Subject | Contract |
| --- | --- |
| Verify Login MFA D1 | 1008 is reserved and unused; expiry returns 1005 |
| Web transport D2 | Refresh token only in HttpOnly cookie; never JSON |
| Atomic Login MFA D3 | Sign before commit; dependency failure rolls back; valid OTP can be retried |
| Credential/device D4 | Validate recorded generation and installation; revoked device never re-registers |
| Throttling D5 | Route throttle 429/1009 and challenge attempt cap both apply |
| Alerts D6 | Durable new-device alert obligation in SQL; dispatch after commit |
| Global guard | APP\_GUARD with explicit @Public exceptions; invalid session 401/1020 |
| Password-change gate | Current must\_change\_password; 403/1043; allow only minimal /me, Change Password and Logout Current Session when implemented; no Super Admin bypass |
| Password change | Current password required, current plus previous three password checks, all sessions/refresh tokens revoked, cookie cleared, fresh Login + MFA |
| Existing code allocation | 1031–1043 approved; 0005 CSRF rejection; 0004 historical/reserved |
| Browser policy | Explicit origins, trusted Referer fallback when Origin absent, fail closed without trusted evidence on protected web authentication flows; SameSite=Lax |
| Local frontend | http://localhost:5173 |
| Audit implementation | PR #100 merged by the user; new implementation must integrate and validate against it |
| Storage/module boundary | SQL Identity/Authorization/Notifications; durable Audit to Cosmos; application ports between modules |

## Approved decisions

| ID | Approved decision | Reason and affected contracts |
| --- | --- | --- |
| D1 | Reconcile new invitation issuance to 48 hours, 32 random bytes, canonical base64url and SHA-256. Persisted expires\_at stays authoritative. Explicitly migrate/supersede retained HMAC-era tokens. | Runtime config says 48 hours; cryptographic standard specifies SHA-256. Older 72-hour/seven-day/HMAC guidance must be marked historical. APIs 12, 13, 16, 17 and utilities need aligned verifier contracts. |
| D2 | Activation ends with ACTIVE and loginRequired=true; no automatic session/token issuance. Require fresh Login + Login MFA. REGISTERED password-authenticated Login starts ACTIVATION MFA instead of normal Login MFA. | Makes activation recovery explicit and avoids claiming a pre-session device binding that current entities do not persist. Amends older activation example that creates a session. Login/API index/activation specs must change together. |
| D3 | Add nullable context\_id, credential\_version and challenge\_group\_id to mfa\_challenges for activation; populate all three for new ACTIVATION challenges. Carry cumulative attempt/resend counters across replacements and enforce a 30-minute activation recovery window. Legacy unbound activation contexts fail closed. | Existing model recommends context\_id but does not define it as a column. This closes reset/race/cross-purpose gaps. Fresh password-authenticated recovery may start a new bounded family under user/IP throttles. |
| D4 | Authorized invitation resend may recover PENDING or EXPIRED invitations for still-INVITED users; rotate token\_hash on the same invitation row, preserve source ID/history and cumulative cap, renew expiry from now. | Existing entity permits create/update. Stable source\_id avoids migration of pending assignments to replacement invitation rows. REVOKED/ACCEPTED/SUPERSEDED stay terminal. |
| D5 | USER.INVITE governs send, resend and revoke of outstanding invitations; Self session and device actions use ownership. Internal administrative actions will use SESSION.REVOKE / DEVICE.REVOKE and their scope/step-up metadata. The cross-user administrative HTTP interface is deferred for this release (reconciliation of 15 October 2026, I-5). | Preserves the seeding decision that self-service permissions are not separate catalogue entries. No hardcoded role hierarchy or inviter-only authority. |
| D6 | Add ACTIVATION\_OTP with mandatory EMAIL and no IN\_APP, short-lived protected OTP payload, registered active template. Use 600-second activation OTP validity from current config/Verify Login MFA spec, 30-second resend cooldown, five incorrect attempts and five resends. Register approved activation/invitation audit names before use. | Earlier project discussions used 30-second OTP validity; current runtime config and Verify Login MFA use 600. The approved validity is 600 seconds; 30 seconds refers to resend cooldown and the earlier validity decision is superseded. Existing LOGIN\_OTP is login-specific. |
| D7 | Use the rate limits/DTO caps/pagination and new incremental error allocations below, with the stable allocations below. | Published remaining routes lack numerical endpoint-specific throttle contracts. Values are the approved implementation baseline; environment provisioning remains required. |
| D8 | Require shared SQL unit of work through Authorization ports for invite/create/cancel/activation and one per-user credential/security gate for concurrent auth/revoke/password actions. | No invented distributed atomicity. If either port cannot enlist or revalidate, implementation must stop and present a concrete durable alternative; no split-commit success is acceptable. |

### Activation recovery amendment

Login must preserve the generic 401/1001 behavior until correct password verification establishes identity. After verifying current password, an eligible REGISTERED user receives an activation challenge, never normal access or a normal LOGIN challenge. The response retains the existing MFA response fields and adds an explicit discriminant: `nextStep: VERIFY_ACTIVATION_MFA`; normal ACTIVE Login uses `nextStep: VERIFY_LOGIN_MFA`. Verify Login MFA and Login resend must refuse ACTIVATION purpose. Update DTO/OpenAPI, client handling and API 3.5.1.1–3 together.

Under the user credential/security gate: verify the current credential generation, find the trusted accepted invitation context, invalidate older activation contexts, create a fresh purpose-bound challenge and durable ACTIVATION\_OTP delivery obligation. Incorrect password remains an ordinary failed login attempt. Correct password does not make login\_result SUCCESS or issue tokens. Approved D2 adds terminal `ACTIVATION_REQUIRED` to `IDENTITY_LOGIN_RESULT` and the login\_attempts check constraint. Set that result after accepting the durable activation challenge handoff, retaining credential/client-device context and session\_id=NULL, with failure\_reason=NULL. It means password authentication succeeded but normal authentication did not complete because account activation is required; it is neither LOGIN\_SUCCEEDED nor LOGIN\_FAILED. Subsequent activation is tracked by its group-bound MFA records and activation audit events. A fresh normal Login + MFA later records SUCCESS and the new session. Existing ACTIVE-user Login retains IN\_PROGRESS until Login MFA completion. This state addition is required together with D2; no fake login success or failure is used.

Activation challenge queries are bound by user/context/credential generation/group; accepted invitation tokens cannot reopen initial password setup. Recovering a context issues a new group ID after password verification, invalidates older pending groups and remains subject to user/IP throttles. Resend carries the same group ID and cannot extend its 30-minute recovery window.

### Approved runtime defaults

All defaults below apply initially to Local/DEV/QA/UAT/PROD and remain environment-configurable. Distributed counters are atomic and server-owned keys are used. Changes to the baseline require documented security/load review.

| Prefix or setting | Per IP | Per user/context | Window | Notes |
| --- | --- | --- | --- | --- |
| IDENTITY\_INVITATION\_VALIDATE\_RATE\_LIMIT | 30 | 10 per protected token verifier | 60 seconds | Align API 12 |
| IDENTITY\_INVITATION\_ACCEPT\_RATE\_LIMIT | 20 | 5 per protected token verifier | 60 seconds | Before expensive password hashing; never raw token key |
| IDENTITY\_ACTIVATION\_VERIFY\_RATE\_LIMIT | 30 | 10 per challenge and 20 per user | 60 seconds | Cumulative five incorrect OTP budget separately enforced |
| IDENTITY\_ACTIVATION\_RESEND\_RATE\_LIMIT | 10 | 5 per user | 60 seconds | 30-second cooldown and five cumulative resends separately enforced |
| IDENTITY\_INVITATION\_MANAGEMENT\_RATE\_LIMIT | 30 | 10 per actor | 60 seconds | Shared create/resend/revoke aggregate budget; per-target cooldown also applies |
| IDENTITY\_CONTEXT\_READ\_RATE\_LIMIT | 120 | 60 per user | 60 seconds | /me returns 429/1072 for endpoint throttling |
| IDENTITY\_SESSION\_LIST\_RATE\_LIMIT | 120 | 60 per user | 60 seconds | No background idle renewal |
| IDENTITY\_SESSION\_REVOKE\_RATE\_LIMIT | 30 | 10 per user | 60 seconds | Internal workflow uses appropriate workload quota |
| IDENTITY\_DEVICE\_LIST\_RATE\_LIMIT | 120 | 60 per user | 60 seconds | Independent recognition lifecycle |
| IDENTITY\_DEVICE\_REVOKE\_RATE\_LIMIT | 30 | 10 per user | 60 seconds | Security cascade remains atomic |
| IDENTITY\_ACTIVATION\_RECOVERY\_WINDOW\_MINUTES | — | 30 minutes | Per fresh password/acceptance context | First challenge time; successors cannot extend it |
| DTO caps | — | 20 assignments / 20 scopes per assignment | Per invitation request | Authorization still validates every assignment |
| Pagination | — | page=1, limit=20, max limit=100, max page=10000 | Per list | Strict integers and deterministic ordering |
| IDENTITY\_LOGOUT\_OTHERS\_RATE\_LIMIT | 30 | 10 per user | 60 seconds | 429/1024 with Retry-After; distributed per-route limit (D7) |
| IDENTITY\_LOGOUT\_ALL\_RATE\_LIMIT | 30 | 10 per user | 60 seconds | 429/1027 with Retry-After; distributed per-route limit (D7) |

Use exact setting names by adding `_PER_IP`, `_PER_USER` (or `_PER_ACTOR`, `_PER_CHALLENGE`, `_PER_TOKEN`), and `_WINDOW_SECONDS` to each rate-limit prefix. User/context and IP policies apply together; a missing usable context uses the IP/format policy without creating an enumeration response. The /me endpoint throttle returns 429/1072.

### Central error catalogue

Preserve published meanings for 1001–1043 and the system catalogue; 0004 remains historical/reserved and 0005 is the approved CSRF refusal. The following table reserves the approved 1044–1073 design block. Register exactly these meanings in the repository central catalogue before implementation release; never silently renumber or repurpose a published code. Numbers are four-character strings.

| appCode | HTTP | Meaning | First use |
| --- | --- | --- | --- |
| 1044 | 429 | Invitation acceptance rate limit exceeded | 3.5.1.13 |
| 1045 | 503 | Invitation acceptance temporarily unavailable | 3.5.1.13 |
| 1046 | 400 | Activation challenge is invalid or no longer usable | 3.5.1.14 |
| 1047 | 400 | Activation code is incorrect | 3.5.1.14 |
| 1048 | 400 | Activation code has expired | 3.5.1.14 |
| 1049 | 403 | Activation verification attempts exhausted | 3.5.1.14 |
| 1052 | 429 | Activation MFA rate limit exceeded | 3.5.1.14 |
| 1053 | 503 | Activation MFA temporarily unavailable | 3.5.1.14 |
| 1050 | 429 | Activation resend cooldown is active | 3.5.1.15 |
| 1051 | 403 | Activation resend limit exceeded | 3.5.1.15 |
| 1054 | 409 | User cannot be invited in the current state | 3.5.1.16 |
| 1055 | 429 | Invitation management rate limit exceeded | 3.5.1.16 |
| 1056 | 503 | Invitation management temporarily unavailable | 3.5.1.16 |
| 1057 | 404 | Invitation not found | 3.5.1.17 |
| 1058 | 409 | Invitation cannot be changed in the current state | 3.5.1.17 |
| 1059 | 429 | Invitation resend cooldown is active | 3.5.1.17 |
| 1060 | 403 | Invitation resend limit exceeded | 3.5.1.17 |
| 1061 | 503 | Identity context temporarily unavailable | 3.5.1.19 |
| 1062 | 429 | Session list rate limit exceeded | 3.5.1.20 |
| 1063 | 503 | Session list temporarily unavailable | 3.5.1.20 |
| 1064 | 404 | Session not found | 3.5.1.21 |
| 1065 | 429 | Session revocation rate limit exceeded | 3.5.1.21 |
| 1066 | 503 | Session revocation temporarily unavailable | 3.5.1.21 |
| 1067 | 429 | Device list rate limit exceeded | 3.5.1.22 |
| 1068 | 503 | Device list temporarily unavailable | 3.5.1.22 |
| 1069 | 404 | Device not found | 3.5.1.23 |
| 1070 | 429 | Device revocation rate limit exceeded | 3.5.1.23 |
| 1071 | 503 | Device revocation temporarily unavailable | 3.5.1.23 |
| 1072 | 429 | Identity context rate limit exceeded | 3.5.1.19 |
| 1073 | 503 | Authentication validation temporarily unavailable | 3.5.1.I1 / global guard |
| 1078 | 429 | Step-up MFA resend cooldown has not elapsed | 3.5.1.28 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1079 | 403 | Maximum step-up MFA resend attempts exceeded | 3.5.1.28 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1080 | 429 | Step-up MFA request rate limit exceeded | 3.5.1.28 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1081 | 503 | Step-up MFA request temporarily unavailable | 3.5.1.28 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1082 | 401 | Incorrect step-up MFA code, retries remain | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1083 | 401 | Step-up MFA challenge expired | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1084 | 403 | Step-up MFA attempts exhausted | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1085 | 401 | Step-up MFA challenge invalid or unusable | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1086 | 429 | Step-up MFA verification rate limit exceeded | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |
| 1087 | 503 | Step-up MFA verification temporarily unavailable | 3.5.1.29 (approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed) |

### Schema and catalogue amendments

| Target | Exact amendment |
| --- | --- |
| mfa\_challenges | `context_id UNIQUEIDENTIFIER NULL`, application-level accepted-invitation context; `credential_version INT NULL`, positive when present; `challenge_group_id UNIQUEIDENTIFIER NULL`, root activation challenge ID. For new ACTIVATION writes all three are required; API checks legacy rows fail closed. A new migration preserves applied history. Add index on user\_id/purpose/context\_id/status/created\_at appropriate to latest-context lookup. Add a challenge\_group\_id/created\_at lookup index. No arbitrary SQL FK across multiple purposes; new activation group IDs bind the root challenge and are retained on every successor. |
| MFA attempts | Successors copy cumulative attempt\_count/max\_attempts and resend\_count+1/max\_resends. Recovery-window origin comes from the root challenge created\_at using challenge\_group\_id. Serialize creation and supersession. A fresh password-authenticated recovery gets a new group ID; resend preserves it. |
| Activation recovery tracker | Add terminal `ACTIVATION_REQUIRED` to IDENTITY\_LOGIN\_RESULT and the login\_attempts check constraint. It represents successful password verification routed to activation without a session; failure\_reason=NULL, session\_id=NULL. Normal ACTIVE login results retain existing meanings. Amend LoginAttemptTracker and related retention/reporting consumers. New follow-up migration only. |
| Identity constants / Audit validation | Register USER\_INVITED, USER\_REGISTERED, USER\_ACTIVATED, USER\_INVITATION\_SENT, USER\_INVITATION\_ACCEPTED, USER\_INVITATION\_RESENT, USER\_INVITATION\_REVOKED and MFA\_CHALLENGE\_RESENT, or map to existing exact-semantic registered types if found in the central Audit catalogue. API 12’s approved validation names must also be checked. Never publish undefined events or rewrite history. |
| Notifications types/channels/templates | Add ACTIVATION\_OTP, EMAIL mandatory, otpCode/expiresInMinutes (IB-59, 2026-12-06; was expiresInSeconds); approved protected payload/retention. Keep USER\_INVITATION and the new-device SECURITY\_ALERT contracts (the SECURITY\_ALERT category is owned by the Notifications reconciliation). Add DEVICE\_REVOKED: SYSTEM, default and requested HIGH, max CRITICAL, mandatory EMAIL only, variables firstName and revokedAt (15 October 2026 session/device reconciliation). The deferred follow-up is reported implemented in PR #117 (commit 1f1f56e): the type, mandatory EMAIL mapping and template are seeded; Revoke Device is exposed for self-service. Deployment and provider delivery remain separately verified. |
| Authorization port | Explicit transaction-aware pending-assignment create/revalidate/activate/cancel contracts; no direct persistence imports. Exact assignment DTO/scope enum projection must match Authorization definitions. |
| Identity security concurrency | All Login MFA, Refresh, password, session and device mutation paths use one documented user credential/security gate and compatible lock order; locks are held through commit and followed by conditional state checks. |
| Session / refresh revoke reasons | Add USER\_LOGOUT\_ALL\_SESSIONS to IDENTITY\_SESSION\_REVOKE\_REASON, IDENTITY\_REFRESH\_REVOKE\_REASON, CK\_user\_sessions\_revoke\_reason and CK\_refresh\_tokens\_revoke\_reason through a new migration. USER\_LOGOUT\_ALL\_DEVICES stays as a historical value; no rows are rewritten. Add IDENTITY\_RESOURCE\_TYPE.USER\_SESSION (D5). |

### Approved ACTIVATION\_OTP email template

Subject: Your InsightBox account activation code

Body: Your InsightBox account activation code is {{otpCode}}. It expires in {{expiresInMinutes}} minutes. Do not share this code. If you did not start this activation, do not use the code and contact your platform administrator through a trusted channel.

The email destination comes from the trusted user record. No OTP appears in IN\_APP, push, audit, logs or tracing. Provider payload visibility/retention must follow the established protected OTP delivery policy; a plaintext general-purpose outbox is not permitted.

* * *

# Previously published and approved allocations 1001–1043

| appCode | HTTP | Meaning |
| --- | --- | --- |
| 1001 | 401 | Authentication failed |
| 1002 | 429 | Login request rate limited |
| 1003 | 503 | Authentication/MFA initiation unavailable |
| 1004 | 401 | Incorrect Login MFA OTP; retries remain |
| 1005 | 401 | Login MFA challenge/flow expired |
| 1006 | 403 | Login MFA attempts exhausted |
| 1007 | 401 | Login MFA challenge invalid/unusable |
| 1008 | — | Historical authentication-flow expiry allocation; reserved, never returned |
| 1009 | 429 | Login MFA verification rate limited |
| 1010 | 503 | Authentication completion unavailable |
| 1011 | 429 | Login MFA resend cooldown |
| 1012 | 403 | Login MFA maximum resends exceeded |
| 1013 | 401 | Login MFA resend challenge invalid/unusable |
| 1014 | 401 | Login MFA resend authentication flow expired |
| 1015 | 429 | Login MFA resend rate limited |
| 1016 | 503 | Login MFA resend unavailable |
| 1017 | 401 | Refresh credential/session invalid or no longer usable |
| 1018 | 429 | Refresh requests rate limited |
| 1019 | 503 | Refresh unavailable |
| 1020 | 401 | Authenticated session invalid or expired; shared global guard |
| 1021 | 429 | Logout Current Session rate limited |
| 1022 | 503 | Logout Current Session unavailable |
| 1023 | — | Historical Logout Others authentication failure; preserved/reserved, guarded route uses 1020 |
| 1024 | 429 | Logout Other Sessions rate limited |
| 1025 | 503 | Logout Other Sessions unavailable |
| 1026 | — | Historical Logout All authentication failure; preserved/reserved, guarded route uses 1020 |
| 1027 | 429 | Logout All Sessions rate limited |
| 1028 | 503 | Logout All Sessions unavailable |
| 1029 | 429 | Forgot Password rate limited |
| 1030 | 503 | Forgot Password initiation unavailable |
| 1031 | 400 | Reset token invalid or unusable; Verify Reset and Reset Password |
| 1032 | 429 | Verify Password Reset rate limited |
| 1033 | 503 | Verify Password Reset unavailable |
| 1034 | 400 | Password does not meet policy or history requirements; Reset/Change/Initial Password |
| 1035 | 429 | Reset Password rate limited |
| 1036 | 503 | Reset Password unavailable |
| 1037 | 400 | Current password incorrect |
| 1038 | 429 | Change Password rate limited |
| 1039 | 503 | Change Password unavailable |
| 1040 | 400 | Invitation invalid or unusable; Validate/Accept |
| 1041 | 429 | Invitation validation rate limited |
| 1042 | 503 | Invitation validation unavailable |
| 1043 | 403 | Password change required; restricted session |

Reserved entries preserve published historical meanings; they are not recycled. Endpoint-specific Authorization failures retain their own catalogue. Repository error-codes.md and implementation constants must synchronize with this documented registry before release.

## Invitation release reconciliation — 15 October 2026

Approved on 2026-10-15

### Discovery and placement public errors

| appCode | HTTP | Public message | Use |
| --- | --- | --- | --- |
| 1074 | 503 | Invitation discovery temporarily unavailable | List/Get invitations |
| 1075 | 503 | Identity metadata temporarily unavailable | Password policy / Identity configuration; already defined before this reconciliation |
| 1076 | 429 | Identity discovery rate limit exceeded | Identity discovery endpoints; Retry-After required |
| 1077 | 404 | Invitation not found or unavailable | Administrative Get Invitation; do not reuse public token validation errors |
| 3010 | 503 | User directory temporarily unavailable | List Users / Eligible Reporting Managers |
| 3011 | 429 | User directory rate limit exceeded | User directory endpoints; Retry-After required |
| 3012 | 403 | Reporting manager not eligible | Send Invitation authoritative placement refusal |
| 3015 | 422 | Department is not eligible | Send Invitation; User Management-owned allocation. Definitive Accept ineligibility remains1040. |

1075 was already documented as Identity metadata temporarily unavailable; this preserves that meaning. 20 assignments and 20 scopes per requested assignment are request limits, not a cumulative limit on persisted active scopes. Bearer-only Send/Resend/Revoke Invitation have no unconditional Origin/Referer check and no CSRF 0005 response.

### Activation failure and response naming

Permanent reporting-placement invalidity at public activation is 400/1046; dependency unavailability is 503/1053. Both roll back all cross-module activation work; no silent reparenting. REGISTERED Login without eligible accepted invitation provenance returns generic 401/1001; true infrastructure outages retain the Login dependency boundary.

Retain existing endpoint response contracts: Login/Login MFA uses destinationMasked and UTC expiresAt; activation uses maskedDestination and remaining expiresInSeconds (and the activation DTO’s documented cooldown fields). These are endpoint-specific fields, not aliases. Frontend normalizes them in its API adapter; do not silently rename wire fields. Remaining seconds are computed server-side, nonnegative; timestamp fields use UTC ISO-8601 with Z.

### Additional reconciled implementation contracts

| Item | Decision |
| --- | --- |
| Configuration | Identity discovery uses IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_IP / PER\_USER / WINDOW\_SECONDS, defaults 120 / 60 / 60. User directory uses USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP / PER\_USER / WINDOW\_SECONDS with the same defaults. Public password policy applies only the IP quota. Exact names are now documented; align implementation names if different. |
| Audit | Validate Invitation uses USER\_INVITATION\_VALIDATED / USER\_INVITATION\_VALIDATION\_FAILED; USER\_REGISTERED is acceptance and MFA\_CHALLENGE\_RESENT is resend. User Management now has its own documented transition events; central mappings must be verified. |
| Pagination | List Roles and List Role Permissions return array data plus top-level meta. Capability continuation uses a strict canonical unpadded base64url full sort tuple; any disabled projection switch returns 409/2022, not empty 200. |
| Placement | Reporting context is server-resolved, scoped by ordinary Head/Manager subtree policy and selected ancestor. Super Admin cross-Head placement remains permitted subject to operation authority and delegation. Fallback checks use eligible intermediates within the chosen branch. |
| Dates / labels | Use Sales Executive with immutable SALES\_EXECUTIVE. dateOfJoining is nullable YYYY-MM-DD, not a timestamp. |
| Invitation columns | Required SQL model includes revoke\_reason, revoked\_by, updated\_at. Claude reports migration implemented; documentation does not certify deployment. |

## Reconciliation — session and device APIs (15 October 2026)

Approved on 2026-10-15

### Approved decisions

| ID | Approved contract |
| --- | --- |
| I-1 Logout-all reason | The canonical revoke reason for Logout All Sessions is `USER_LOGOUT_ALL_SESSIONS`. It is written on every session and refresh token that call revokes. Add it to IDENTITY\_SESSION\_REVOKE\_REASON, IDENTITY\_REFRESH\_REVOKE\_REASON and both SQL CHECK constraints, using a new follow-up migration. `USER_LOGOUT_ALL_DEVICES` stays in both vocabularies and both CHECKs as a historical value: existing rows are never rewritten and new code never writes it. Logout-others and logout-all end sessions and refresh capability. They never revoke recognized devices. |
| I-2 Browser policy | All six routes are bearer-only self-service routes. They carry no unconditional Origin/Referer requirement, and 403/0005 cannot be returned. Remove every 403/0005 example from the six specifications. Logout All Sessions, and any revocation of the caller's own current session or device, clears the refresh cookie with the exact issued scope (name, path, SameSite, Secure). Clearing the cookie does not make cookie-only authentication acceptable on these routes. |
| I-3 Audit | Logout-others publishes one LOGOUT\_ALL\_OTHER\_DEVICES event and logout-all publishes one LOGOUT\_ALL\_SESSIONS event. Each is a single bulk event carrying bounded counts only, never one event per session and never an id list. Revoke Device publishes DEVICE\_REVOKED once, for the actual device transition, with bounded counts {sessionsRevoked, refreshTokensRevokedCount, pushRegistrationsRevoked, pendingAuthContextsInvalidated}. It also publishes the existing SESSION\_REVOKED event once for each session that actually transitions, with resource = that session. These events are linked by trusted correlation and device-resource context. No bulk event is named SESSION\_REVOKED. Affected records keep the DEVICE\_REVOKED reason and their timestamps. A no-op retry publishes no transition event. When an already-revoked device is repaired, only the descendant transitions that actually happen are audited, and the original device history is kept. Audit acceptance commits atomically with the revocation SQL transaction. Verification uses the real Audit validator and the stored records. |
| I-4 / D1–D3 Device-revoked notification | New Notifications type DEVICE\_REVOKED: category SYSTEM, default priority HIGH, Identity requests HIGH, maximum priority CRITICAL. It is mandatory, EMAIL only, not schedulable and not broadcastable, and requires an active seeded en-IN EMAIL template (3.7.5, 3.7.6, 3.7.7), which is supplied by the PR #117 follow-up (3.7.7.14). Identity calls the transaction-aware Notifications client NotificationClient.create(command, { uow }) inside the revocation SQL unit of work. No new Identity notification outbox is added for this flow. The durable request is accepted inside the transaction. Provider delivery happens after commit (dispatch()), with retry and actionable failures. The idempotency key is DEVICE\_REVOKED:<deviceId>, bound to the single committed device transition, so a no-op retry or repair creates nothing new. The email carries no token, raw clientDeviceId, exact location or sensitive device detail. revokedAt is a string the producer formats explicitly in UTC (for example 15 Oct 2026, 10:42 UTC). It is the event time, not the delivery time; the canonical UTC instant stays in security records and Audit. The API response never claims delivery, and a provider failure cannot undo the revocation. The deferred follow-up is reported implemented in PR #117 (commit 1f1f56e): the type, mandatory EMAIL mapping and template are seeded; Revoke Device is exposed for self-service. Deployment and provider delivery remain separately verified. |
| I-5 Administrative mode | This release exposes self-service HTTP only. Revoke Session and Revoke Device keep transaction-aware revocation primitives for trusted Identity workflows. The cross-user administrative interface (the SESSION.REVOKE / DEVICE.REVOKE path in D5) is **deferred**. There is no unrestricted system bypass. |
| D4 Cascade switch retired | `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE` is retired. It is removed from active configuration, validation and env examples. A value left in an environment is ignored and cannot disable the cascade. **N1:** one startup warning names the key `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE`, never its value. Verified @ 5ff56b1: environment validation runs through `ConfigModule.forRoot` with `validationOptions: { abortEarly: false }` (`app.module.ts:72`), for which `@nestjs/config` defaults `allowUnknown: true`, so a leftover key never fails startup. Global unknown-variable handling is not changed for this. |
| D5 Session audit resource | `SESSION_REVOKED` names the session itself as its resource, with resource type `USER_SESSION`. The Identity resource catalogue has no equivalent today; it holds USER, USER\_DEVICE, DEVICE\_PUSH\_TOKEN, USER\_INVITATION, MFA\_CHALLENGE, PASSWORD\_RESET\_REQUEST, REFRESH\_TOKEN\_FAMILY and LOGIN\_ATTEMPT. Register the exact Audit mapping and test it through the real validator. |
| D6 Logout-others renewal | A successful, explicitly requested Logout All Other Sessions may renew the surviving current session **after commit**. It first rechecks that the session is still ACTIVE, caps idle expiry at absolute expiry, and never resurrects a terminal session. |
| D7 Logout limits | Logout-others and logout-all each get an explicit, distributed, per-route limit: 30 per IP and 10 per user per 60 seconds, configurable through `IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS` and `IDENTITY_LOGOUT_ALL_RATE_LIMIT_PER_IP` / `_PER_USER` / `_WINDOW_SECONDS`. These return 429/1024 and 429/1027 with Retry-After, in addition to the global throttler. |

### Additional Identity requirements

- **Shared security gate.** Login MFA, Refresh, password change/reset, session revocation and device revocation all use one per-user SQL security gate.

- **Device revocation cascade.** Device revocation invalidates bound pending LOGIN contexts, sessions, refresh capabilities and active push registrations. It does not cancel unrelated activation challenges.

- **Lists are passive reads.** The session and device lists do not extend idle expiry (`@PassiveSessionRead`).

- **Already-terminal targets.** An already-terminal **owned** target may return 200, but only after normal authentication and ownership checks. History is kept and surviving active descendants are repaired. A missing target and a foreign target are indistinguishable (404/1064, 404/1069).

- **No unconditional retry promise.** If the caller revoked their own current session or device, a retry presented with that session normally fails the guard with 401/1020. Specifications must not promise unconditional 200 retries.

- **3.5.1.23 correction.** `user_devices.revoke_reason` exists as `VARCHAR(50) NULL`, constrained by `CK_user_devices_revoke_reason` IN (`USER_REMOVED`, `ADMIN_REVOKED`, `LOST_DEVICE`, `SUSPICIOUS_ACTIVITY`, `SECURITY_POLICY`). Self-service revocation records `USER_REMOVED`; the cascaded sessions and refresh tokens record `DEVICE_REVOKED`.

- **Restricted sessions.** A session restricted by a required password change gets 403/1043 on all six routes.

### Identity projections for Authorization (D18)

One Identity-owned adapter serves two **separate**, purpose-specific projections. Both read in the caller's unit of work and run under the protected-continuity protocol (3.5.2.0 §9 item 12).

1. **Directory projection.** Returns `userId`, `displayName` and the actual Identity status. It carries no email and no credential or security internals. The result marks each id FOUND or MISSING (authoritatively absent). If Identity cannot answer for the whole batch, the result is INCOMPLETE/UNAVAILABLE for the batch as a single outcome.

2. **Security-eligibility projection.** Returns Identity's own eligibility result plus the facts the survivor check needs: status ACTIVE; whether a usable credential is present; the mustChangePassword restriction; and an administrative hold (status LOCKED, SUSPENDED, DEACTIVATED or INACTIVE). A temporary credential lockout (`locked_until`) is reported separately and does **not** disqualify. It returns no hashes, peppers, credential rows or unrestricted user objects.

Security-only fields never flow into an HTTP directory DTO.

### Protected-continuity obligations on Identity (3.5.2.0 §9 item 12)

- **Writers that must take the lock.** Any operation that can **reduce** a user's eligibility takes the Identity per-user gate and **then** `security:protected-administration` (sp\_getapplock, Exclusive, transaction-owned, timeout `DATABASE_LOCK_TIMEOUT_MS`). That covers status changes to LOCKED, SUSPENDED, DEACTIVATED or INACTIVE; credential removal or disable; and setting mustChangePassword=true on an existing user. Identity takes the lock unconditionally for these rare operations, without first checking whether the user holds a protected assignment.

- **Writers that do not need it.** Eligibility-increasing changes (activation, a password change that clears mustChangePassword, a reset that clears a lockout) and the temporary failed-login lockout (`locked_until`).

- **Current state, verified in code @ 5ff56b1.** No Identity code path reduces an existing user's eligibility today. The only user status transitions are INVITED→REGISTERED (`src/modules/identity/application/invitation-acceptance.service.ts:252-255`) and REGISTERED→ACTIVE (`activation-mfa-verification.service.ts:232-236`). LOCKED is only read (`session-validation.service.ts:209`). `mustChangePassword: true` is set only when the Super Admin provisioner creates a new user (`super-admin-account-provisioner.ts:180`). The obligation therefore binds **future** writers.

- **Enforcement.** A shared helper (for example `ProtectedAdministrationGate` in `src/shared/security` or `src/shared/authorization`), used by both modules, plus an architecture or unit test proving that every Identity eligibility-reducing method acquires it. This is a **release gate**, not a verification claim.

- **Holds on the last administrator (N3, approved).** An ordinary administrative eligibility-reducing change (hold, suspension, deactivation, credential removal, forced password change) runs the anti-lockout survivor check under `security:protected-administration` and is refused when it would remove the final eligible administration path. Anti-lockout is NOT an absolute prohibition on security containment: a future trusted incident-containment workflow that suspends a compromised final administrator needs a separately approved emergency procedure, durable Audit and controlled operator recovery; it is never an ordinary API override, environment switch or client-supplied bypass flag. This release introduces no emergency HTTP bypass. Future Identity hold APIs define their own public error mapping before exposure. Temporary failed-password lockout (`locked_until`) stays separate and never disqualifies a survivor. Owner: to be assigned.

### Error catalogue effects

No new code is allocated and no meaning changes. When each route ships, these allocated codes move from "allocated, not yet returned" to returned:

| appCode | HTTP | Meaning (unchanged) | Route |
| --- | --- | --- | --- |
| 1024 / 1025 | 429 / 503 | Logout Other Sessions rate limited / unavailable | 3.5.1.6 |
| 1027 / 1028 | 429 / 503 | Logout All Sessions rate limited / unavailable | 3.5.1.7 |
| 1062 / 1063 | 429 / 503 | Session list rate limit / unavailable | 3.5.1.20 |
| 1064 / 1065 / 1066 | 404 / 429 / 503 | Session not found / revocation rate limit / unavailable | 3.5.1.21 |
| 1067 / 1068 | 429 / 503 | Device list rate limit / unavailable | 3.5.1.22 |
| 1069 / 1070 / 1071 | 404 / 429 / 503 | Device not found / revocation rate limit / unavailable | 3.5.1.23 |

1023 and 1026 remain historical and reserved; the guarded routes use 401/1020. None of the six routes returns 0005. The shared responses still apply: 400/0001, 401/1020, 403/1043, 503/1073, and 500/0000 "Unexpected system failure". Every reachable 429 carries Retry-After. A lock or deadlock timeout under the protocol maps to the route's own 503 code.

### Revoke reason vocabulary

| Operation | user\_sessions.revoke\_reason | refresh\_tokens.revoke\_reason | user\_devices.revoke\_reason |
| --- | --- | --- | --- |
| Logout All Other Sessions (3.5.1.6) | USER\_LOGOUT\_ALL\_OTHER\_DEVICES | USER\_LOGOUT\_ALL\_OTHER\_DEVICES | unchanged |
| Logout All Sessions (3.5.1.7) | **USER\_LOGOUT\_ALL\_SESSIONS** (new) | **USER\_LOGOUT\_ALL\_SESSIONS** (new) | unchanged |
| Revoke Device (3.5.1.23), self-service | DEVICE\_REVOKED | DEVICE\_REVOKED | USER\_REMOVED |
| Historical rows only | USER\_LOGOUT\_ALL\_DEVICES (never written again) | USER\_LOGOUT\_ALL\_DEVICES (never written again) | — |

3.5.1.21 keeps the session/refresh reason stated in its own reconciled specification.

### Identity status LOCKED vs credential lockout

| Term | Meaning | Effect on anti-lockout survivor eligibility and recovery |
| --- | --- | --- |
| `users.status = LOCKED` | An administrative or security hold set by an authorized administrator or security process. It does not clear with time. | Disqualifies |
| `user_credentials.locked_until` | A time-bounded login lockout after failed password attempts. It clears when the time passes or on successful recovery. | Does **not** disqualify. Remains recoverable through Forgot/Reset Password. |

### Cross-module lock order (Identity side)

The Identity-side lock order (3.5.2.0 §9 item 12) is a subset of steps 1, 2, 6, 7, 8 and 9 of the canonical lock order (3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]). The numbers 1 to 6 below are local to this list and are not platform step numbers: 1 is canonical step 1, 2 is step 2, 3 is step 6, 4 is step 7, 5 is step 8 and 6 is step 9.

1. Identity invitee-email lock

2. Identity per-user security gate(s), in ascending normalized userId order when more than one

3. `user-management:hierarchy`

4. `security:protected-administration`

5. Authorization `protectedRole(roleId)` / `delegation(roleId)`

6. Authorization `assignment(userId, roleId)`

Identity flows follow this order. **Release fix item (owner to be assigned):** Revoke User Invitation currently takes gate → Authorization cancel (assignment locks) → UM `endForInvitation`. It must take UM before Authorization. Fixing it is not verification of the protocol; the race tests in 3.5.2.0 §9 item 12 are the release gate.

## Create-user and Department amendment — 17 October 2026

3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]] governs the new design: canonical SALES\_EXECUTIVE, required invitation phone and Department, protected Super Admin excluded from ordinary invitations, Executive no invitation capability, and managed Department metadata. New error3015 is a documented Send Invitation business response; dependency errors preserve owning API meanings.

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

New Department permissions/events are in 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]]. The existing 14-permission anti-lockout set is unchanged; Department metadata does not become part of that security survivor set.

## Employee-code and state ownership

Send adds server-generated employeeCode for ordinary internal users, owned by User Management. Keep canonical Identity statuses unchanged; directory PENDING/ACTIVE/INACTIVE are derived labels. Bank employment remains deferred. Accept definitive Department ineligibility400/1040; dependency503/1045. No new Identity error allocation.

## Active Clients amendment, 2026-11-01 (tenant access gate built in slice 2; bank first-user port built in slice 3; Sales CRM routes and codes 4125 to 4129 built in slice 4; local only)

note5a2c8498ed7epanel\_c1

**Tenant access gate (4002, TENANT\_INACTIVE): built 2026-11-01 in Active Clients slice 2. Bank first-user port (3.5.1.I4): built in slice 3. Codes 4125 to 4129: built 2026-11-01 in slice 4 (Sales CRM routes 3.5.11.27 to 3.5.11.35, commit 75d900b on local branch feat/active-clients).** Local validation only: not pushed, not deployed, GitHub CI not run. Source: docs/decisions/2026-11-01-active-clients.md (A15, A20, D27, D31, "Error codes", build logs of slices 2 to 4), ADR-0065 and ADR-0066. **No new Identity code is allocated** (the next free Identity code stays 1078). The rows below are the codes that Identity-facing flows return for the tenant lifecycle gate and for the bank first-user port; their owners are named.

**Tenant access gate (4002, TENANT\_INACTIVE): built 2026-11-01 in Active Clients slice 2. Bank first-user port (3.5.1.I4): built in slice 3. Codes 4125 to 4129: built 2026-11-01 in slice 4 (Sales CRM routes 3.5.11.27 to 3.5.11.35, commit 75d900b on local branch feat/active-clients).** Local validation only: not pushed, not deployed, GitHub CI not run. Source: docs/decisions/2026-11-01-active-clients.md (A15, A20, D27, D31, "Error codes", build logs of slices 2 to 4), ADR-0065 and ADR-0066. **No new Identity code is allocated** (the next free Identity code stays 1078). The rows below are the codes that Identity-facing flows return for the tenant lifecycle gate and for the bank first-user port; their owners are named.

| appCode | HTTP | Meaning | Owner and where it appears in Identity-facing flows |
| --- | --- | --- | --- |
| 4002 | 403 | Gains the definition "the bank is not ACTIVE" (its catalogue row said "thrown by the future Tenant Resolver"; the tenant access gate is its first use). Existing `TenantSuspendedException`. Message: Access to this organisation is currently disabled. (PO ruling A30, 2026-11-01). | Platform tenancy code, used by the Identity access-token guard step 3b (3.5.1.I1) for an external role holder whose banks are all not ACTIVE. 4001 is not used by this feature. |
| 4125 | 404 | Client not found | Sales CRM. Mapped from a `BANK_FIRST_USER_PORT` refusal `TENANT_NOT_ACTIVE` whose current status is UNKNOWN or PROSPECT (3.5.1.I4). |
| 4126 | 409 | This client is not active | Sales CRM. Mapped from `TENANT_NOT_ACTIVE` whose current status is INACTIVE (3.5.1.I4). |
| 4127 | 409 | This client is not archived | Sales CRM. Restore Client only; not produced by the Identity port. |
| 4128 | 409 | An HR Admin has already been invited for this client | Sales CRM. Mapped from `ALREADY_INVITED` (a PENDING unexpired invitation or an ACTIVE first user exists). |
| 4129 | 409 | There is no pending HR Admin invitation to resend | Sales CRM. Mapped from `NOT_RESENDABLE` (none, expired, revoked or accepted). |

Other port refusals use existing Identity and platform codes: `EMAIL_UNAVAILABLE` maps to `409/1054`, `COOLDOWN` to `429/1059` with Retry-After, `LIMIT` to `403/1060`, `RATE_LIMITED` to `429/4108` with Retry-After, `STEP_UP_REQUIRED` to `403/2009`, `NOT_PERMITTED` to `403/2008`, `INVALID_REQUEST` to `400/0001`.

Built 2026-11-01 (slice 4): the Sales CRM routes reuse Identity's own exceptions for the three Identity codes, exported from Identity's public-api: 1054 is `UserCannotBeInvitedException` (Invite HR Admin, 3.5.11.31), 1059 is `InvitationResendCooldownException` (429 with Retry-After) and 1060 is `InvitationResendLimitExceededException` (Resend HR Admin Invitation, 3.5.11.32). A shared `BankFirstUserEmailUnavailableException` was designed but does not exist. The Sales CRM exceptions for 4125 to 4129 are `ClientNotFoundException`, `ClientNotActiveException`, `ClientNotInactiveException`, `HrAdminAlreadyInvitedException` and `HrAdminInvitationNotResendableException` (src/modules/sales-crm/domain/).

**Login failure reason (built in slice 2).** The login attempt failure reason vocabulary gains `TENANT_INACTIVE` (constant, `login_attempts` CHECK `CK_login_attempts_failure_reason` dropped and re-added in migration `20261101120000_external_tenant_gate`, and the vocabulary drift spec move together). It is the internal reason when Login or Verify Login MFA refuses because the bank is not ACTIVE; the public answer stays `401/1001` (Login) or `401/1007` (Verify Login MFA), and the attempt never counts toward lockout. The per-step public answers are on 3.5.1.I1.

## Step-up MFA amendment, 2026-11-12

**Status: approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed.** Specifications: 3.5.1.28 Request Step-Up MFA [[3.5.1.28. Request Step-Up MFA API Specification]] (`POST /api/v1/identity/step-up/mfa/challenge`) and 3.5.1.29 Verify Step-Up MFA [[3.5.1.29. Verify Step-Up MFA API Specification]] (`POST /api/v1/identity/step-up/mfa/verify`). Repository record: docs/decisions/2026-11-12-step-up-mfa.md.

### Approved decisions

- D1. Two APIs: Request (3.5.1.28) and Verify (3.5.1.29). Request doubles as the resend.

- D2. The purpose is the existing `SENSITIVE_OPERATION`; no new constant.

- D3. The challenge is bound to the requesting session (`mfa_challenges.session_id`). A challenge of another session or user is `1085` and no attempt is used.

- D4. Verify sets only `user_sessions.mfa_verified_at`; the window is fixed at 15 minutes from verification (`IDENTITY_STEP_UP_MFA_MAX_AGE_MINUTES`). No new token is issued and the login `mfa_challenge_id` is untouched. The existing Authorization step-up check (`403 / 2009`) is then satisfied.

- D5. New notification type `STEP_UP_OTP`, email only.

- D6. The existing `identity.mfa.*` settings and the MFA verify/resend rate-limit settings are reused in separate limiter buckets. No new environment variable or secret.

- D7. Dedicated error codes `1078`–`1087` (table below).

- D8. The existing MFA audit events are reused with `purpose = SENSITIVE_OPERATION` in the metadata. No new event type.

Related rules: the cumulative resend count within one step-up attempt resets after `VERIFIED`, or after the challenge expires or its attempts are used up. Exhausted attempts fail only that challenge (no session revoke, no lock); a new challenge may be requested after the cooldown. A request while MFA is still fresh is allowed. A restricted (must-change-password) session gets `403 / 1043`. Neither API returns `2009`; both are PUBLIC exposure, authenticated session, no permission and no scope.

### Step-up MFA error catalogue extension

These rows are also appended to the Central error catalogue table above.

| Code | HTTP | Meaning | Spec |
| --- | --- | --- | --- |
| 1078 | 429 | Step-up MFA resend cooldown | 3.5.1.28 |
| 1079 | 403 | Step-up MFA maximum resends exceeded | 3.5.1.28 |
| 1080 | 429 | Step-up MFA request rate limited | 3.5.1.28 |
| 1081 | 503 | Step-up MFA request unavailable | 3.5.1.28 |
| 1082 | 401 | Incorrect step-up MFA code, retries remain | 3.5.1.29 |
| 1083 | 401 | Step-up MFA challenge expired | 3.5.1.29 |
| 1084 | 403 | Step-up MFA attempts exhausted | 3.5.1.29 |
| 1085 | 401 | Step-up MFA challenge invalid or unusable | 3.5.1.29 |
| 1086 | 429 | Step-up MFA verification rate limited | 3.5.1.29 |
| 1087 | 503 | Step-up MFA verification unavailable | 3.5.1.29 |

### Approved STEP\_UP\_OTP email template

Subject: Your verification code for a sensitive action

Body: Hello {{firstName}}, Your verification code is {{otpCode}}. It expires in {{expiresInMinutes}} minutes. Use it to confirm the action you started. If you did not start this action, contact your administrator and do not share this code.

The email destination comes from the trusted user record. No OTP appears in IN\_APP, push, audit, logs or tracing. Provider payload visibility/retention must follow the established protected OTP delivery policy; a plaintext general-purpose outbox is not permitted. The notification type `STEP_UP_OTP` is email only; the OTP variable is secret, as for ACTIVATION\_OTP. Status: approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed.

## Web Push token registration amendment, 2026-11-19

Approved 2026-11-19 (repository record docs/decisions/2026-11-19-web-push-registration.md). Adds 3.5.1.30 Register Push Token (`POST /api/v1/identity/devices/current/push-token`) and 3.5.1.31 Unregister Push Token (`DELETE /api/v1/identity/devices/current/push-token`). Status: approved design, NOT STARTED.

### Approved decisions

| # | Decision |
| --- | --- |
| D1 | Only Revoke Device (3.5.1.23) revokes a device's ACTIVE push tokens. Logout Current Session, Logout All Other Sessions, Logout All Sessions, Revoke Session (3.5.1.5, .6, .7, .21) and idle or absolute session expiry never touch push tokens. A frontend that wants pushes to stop at an explicit logout calls 3.5.1.31 before 3.5.1.5. |
| D2 | One `device_push_tokens` row per token (the hash is unique over all history). A token seen again is reactivated or re-bound in place: same device, any status, becomes ACTIVE with failure fields cleared; a token presented for another device (same or another user) is re-bound to the new device, re-encrypted for it, and audited as PUSH\_TOKEN\_REASSIGNED. |
| D3 | A device has at most one ACTIVE token per provider. Registering a token supersedes the device's other ACTIVE tokens (status SUPERSEDED). |
| D4 | The server sets provider FCM; the client sends no provider. The session's device must have platform type WEB, otherwise 403 / 1088. WEB\_PUSH and APNS are not added as provider values. |
| D5 | The token binds to the current session's device only. No device id in the path or body. |
| D6 | Registration works whether or not NOTIFICATION\_PUSH\_ENABLED is on; that setting gates sending only. |
| D7 | No client-configuration API. The Firebase web configuration and the VAPID public key are public values held in the frontend's per-environment build configuration. |
| D8 | The FCM sender message keeps its Android and APNs parts unchanged and adds a Web Push part (`webpush` headers) for web recipients. |

### Error catalogue extension (Identity 1088 to 1092)

| appCode | HTTP | Message | API | Meaning |
| --- | --- | --- | --- | --- |
| 1088 | 403 | Push registration is not supported for this device. | 3.5.1.30 | The session's device is not a WEB device. |
| 1089 | 429 | Push token registration rate limit exceeded. | 3.5.1.30 | Per-IP or per-user limit, with Retry-After. |
| 1090 | 503 | Push token registration temporarily unavailable. | 3.5.1.30 | Persistence or rate limiter unavailable; nothing changed. |
| 1091 | 429 | Push token removal rate limit exceeded. | 3.5.1.31 | Per-IP or per-user limit, with Retry-After. |
| 1092 | 503 | Push token removal temporarily unavailable. | 3.5.1.31 | Persistence or rate limiter unavailable; nothing changed. |

Both APIs also use the existing 404 / 1069 Device not found, the global 401 / 1020 and 403 / 1043, and 400 / 0001 for validation.
