---
pageId: "81920002"
title: "3.5.1. Identity & Authentication API Index"
spaceKey: "MIDAS"
version: 23
lastModified: "2026-12-05T03:26:54.707Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/81920002/3.5.1.+Identity+Authentication+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1. Identity & Authentication API Index

> **Info**
>
> **Current Identity design catalogue: 35 HTTP APIs (29 in the section 4 catalogue, plus 6 added by the 2026-11-19, 2026-11-23 and 2026-11-24 amendments at the end of this page) and 4 internal contracts (3.5.1.I1 to 3.5.1.I4).** Apply the approved contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. New invitation validity is 48 hours with SHA-256 verification; activation OTP validity is 600 seconds; activation recovery is password-authenticated and completion requires fresh Login + Login MFA. The session and device APIs 3.5.1.6, .7 and .20–.23 are approved with corrections by the 15 October 2026 reconciliation on 3.5.1.0. Release 1 (PO-approved 2026-10-28, docs/decisions/2026-10-28-r1-user-management.md) adds 3.5.1.I3 Account Lifecycle and amends 3.5.1.1, 3.5.1.8–3.5.1.10, 3.5.1.13, 3.5.1.14 and 3.5.1.16–3.5.1.18; implementation status: see the 3.5.0 API Implementation Status Index. Amendment 2026-11-12 (PO-approved; BUILT, merged into batch-2 as PR #163 on 2026-11-13; not yet on dev and not deployed): adds 3.5.1.28 Request Step-Up MFA and 3.5.1.29 Verify Step-Up MFA. Amendment 2026-11-24 (PO-approved; BUILT on fix/ib-bug-fixes, pull request #175 into pre-dev, not yet merged or deployed): adds 3.5.1.35 Update My Profile.

noted306eb592187panel\_c1

**Amendment 2026-11-01 (BUILT locally on feat/active-clients; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0066). One INTERNAL contract is added, 3.5.1.I4 Bank First User (`BANK_FIRST_USER_PORT`), used only by Sales CRM; built in slice 3 (commit 0040c56). With it this catalogue is 27 HTTP APIs and 4 internal contracts on that branch; sections 21 and 22 below now count it (4 internal contracts, 3.5.1.I1 to 3.5.1.I4) and the status index (3.5.0) holds the recounted totals. The rule that an external role holder acts only while its bank is `ACTIVE` (tenant access gate, 3.5.2.I4 [[3.5.2.I4. External Tenant Access Contract Specification]]) is built locally in slice 2 (commits d54af62 and 84590bd) for 3.5.1.1, 3.5.1.2, 3.5.1.4, 3.5.1.13, 3.5.1.14 and the access-token guard (3.5.1.I1); 3.5.1.16 and 3.5.1.17 are unchanged (bank roles stay `503/1056`). See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Amendment 2026-11-01 (BUILT locally on feat/active-clients; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0066). One INTERNAL contract is added, 3.5.1.I4 Bank First User (`BANK_FIRST_USER_PORT`), used only by Sales CRM; built in slice 3 (commit 0040c56). With it this catalogue is 27 HTTP APIs and 4 internal contracts on that branch; sections 21 and 22 below now count it (4 internal contracts, 3.5.1.I1 to 3.5.1.I4) and the status index (3.5.0) holds the recounted totals. The rule that an external role holder acts only while its bank is `ACTIVE` (tenant access gate, [3.5.2.I4](/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification)) is built locally in slice 2 (commits d54af62 and 84590bd) for 3.5.1.1, 3.5.1.2, 3.5.1.4, 3.5.1.13, 3.5.1.14 and the access-token guard (3.5.1.I1); 3.5.1.16 and 3.5.1.17 are unchanged (bank roles stay `503/1056`). See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

# Published specification links

| Specification | Published page |
| --- | --- |
| 3.5.1.1 | 3.5.1.1. Login API Specification [[3.5.1.1. Login API Specification]] |
| 3.5.1.2 | 3.5.1.2. Verify Login MFA API Specification [[3.5.1.2. Verify Login MFA API Specification]] |
| 3.5.1.3 | 3.5.1.3. Resend Login MFA OTP API Specification [[3.5.1.3. Resend Login MFA OTP API Specification]] |
| 3.5.1.4 | 3.5.1.4. Refresh Access Token API Specification [[3.5.1.4. Refresh Access Token API Specification]] |
| 3.5.1.5 | 3.5.1.5. Logout Current Session API Specification [[3.5.1.5. Logout Current Session API Specification]] |
| 3.5.1.6 | 3.5.1.6. Logout All Other Sessions API Specification [[3.5.1.6. Logout All Other Sessions API Specification]] |
| 3.5.1.7 | 3.5.1.7. Logout All Sessions API Specification [[3.5.1.7. Logout All Sessions API Specification]] |
| 3.5.1.8 | 3.5.1.8. Forgot Password API Specification [[3.5.1.8. Forgot Password API Specification]] |
| 3.5.1.9 | 3.5.1.9. Verify Password Reset API Specification [[3.5.1.9. Verify Password Reset API Specification]] |
| 3.5.1.10 | 3.5.1.10. Reset Password API Specification [[3.5.1.10. Reset Password API Specification]] |
| 3.5.1.11 | 3.5.1.11. Change Password API Specification [[3.5.1.11. Change Password API Specification]] |
| 3.5.1.12 | 3.5.1.12. Validate Invitation API Specification [[3.5.1.12. Validate Invitation API Specification]] |
| 3.5.1.13 | 3.5.1.13. Accept Invitation / Set Password API Specification [[3.5.1.13. Accept Invitation / Set Password API Specification]] |
| 3.5.1.14 | 3.5.1.14. Verify Activation MFA API Specification [[3.5.1.14. Verify Activation MFA API Specification]] |
| 3.5.1.15 | 3.5.1.15. Resend Activation MFA API Specification [[3.5.1.15. Resend Activation MFA API Specification]] |
| 3.5.1.16 | 3.5.1.16. Send User Invitation API Specification [[3.5.1.16. Send User Invitation API Specification]] |
| 3.5.1.17 | 3.5.1.17. Resend User Invitation API Specification [[3.5.1.17. Resend User Invitation API Specification]] |
| 3.5.1.18 | 3.5.1.18. Revoke User Invitation API Specification [[3.5.1.18. Revoke User Invitation API Specification]] |
| 3.5.1.19 | 3.5.1.19. Get Current User Identity Context API Specification [[3.5.1.19. Get Current User Identity Context API Specification]] |
| 3.5.1.20 | 3.5.1.20. List Active Sessions API Specification [[3.5.1.20. List Active Sessions API Specification]] |
| 3.5.1.21 | 3.5.1.21. Revoke Session API Specification [[3.5.1.21. Revoke Session API Specification]] |
| 3.5.1.22 | 3.5.1.22. List Recognized Devices API Specification [[3.5.1.22. List Recognized Devices API Specification]] |
| 3.5.1.23 | 3.5.1.23. Revoke Device API Specification [[3.5.1.23. Revoke Device API Specification]] |
| 3.5.1.24 | 3.5.1.24. List User Invitations API Specification [[3.5.1.24. List User Invitations API Specification]] |
| 3.5.1.25 | 3.5.1.25. Get User Invitation API Specification [[3.5.1.25. Get User Invitation API Specification]] |
| 3.5.1.26 | 3.5.1.26. Get Password Policy API Specification [[3.5.1.26. Get Password Policy API Specification]] |
| 3.5.1.27 | 3.5.1.27. Get Identity Configuration Metadata API Specification [[3.5.1.27. Get Identity Configuration Metadata API Specification]] |
| 3.5.1.28 | 3.5.1.28. Request Step-Up MFA API Specification [[3.5.1.28. Request Step-Up MFA API Specification]] |
| 3.5.1.29 | 3.5.1.29. Verify Step-Up MFA API Specification [[3.5.1.29. Verify Step-Up MFA API Specification]] |
| 3.5.1.32 | 3.5.1.32. Send Bank User Invitation API Specification [[3.5.1.32. Send Bank User Invitation API Specification]] (Built and validated locally 2026-12-05; not pushed, not deployed) |
| 3.5.1.33 | 3.5.1.33. Validate Bulk Bank User Invitations API Specification [[3.5.1.33. Validate Bulk Bank User Invitations API Specification]] (Built and validated locally 2026-12-05; not pushed, not deployed) |
| 3.5.1.34 | 3.5.1.34. Send Bulk Bank User Invitations API Specification [[3.5.1.34. Send Bulk Bank User Invitations API Specification]] (Built and validated locally 2026-12-05; not pushed, not deployed) |
| 3.5.1.35 | 3.5.1.35. Update My Profile API Specification [[3.5.1.35. Update My Profile API Specification]] (Approved design 2026-11-24, built, not yet merged) |
| 3.5.1.I1 | 3.5.1.I1. Validate Authenticated Session Contract Specification [[3.5.1.I1. Validate Authenticated Session Contract Specification]] |
| 3.5.1.I2 | 3.5.1.I2. Build Authenticated Principal Contract Specification [[3.5.1.I2. Build Authenticated Principal Contract Specification]] |
| 3.5.1.I3 | 3.5.1.I3. Account Lifecycle Contract Specification [[3.5.1.I3. Account Lifecycle Contract Specification]] (INTERNAL, `IDENTITY_ACCOUNT_LIFECYCLE_PORT`; Release 1, PO-approved 2026-10-28) |
| 3.5.1.I4 | 3.5.1.I4. Bank First User Contract Specification [[3.5.1.I4. Bank First User Contract Specification]] (INTERNAL, `BANK_FIRST_USER_PORT`; BUILT locally, slice 3, commit 0040c56; not pushed, not deployed, GitHub CI not run) |

Current implementation is web-only; native transport examples below are future guidance. Global guard invalid authentication is 401/1020, password-change restriction 403/1043, authentication-validation outage 503/1073 and CSRF refusal 403/0005. Public probes /health/live and /health/ready expose minimal status; /health requires authentication. Current numbered specifications and the approved shared catalogue take precedence over older implementation snapshots.

* * *

|  |
| --- |

# 1\. Purpose

This page provides the master index of APIs and application contracts owned by the **Identity & Authentication** module.

The module is responsible for:

```text
Authentication

MFA

Invite-only user onboarding

Account activation

Password management

Password recovery

Session lifecycle

Access-token issuance

Refresh-token lifecycle

Device management

Authenticated-user context
```

The platform does not support public self-signup.

Authorization-specific responsibilities such as:

```
Roles

Permissions

Role assignments

Assignment scopes

Role assignment rules
```

belong to the Authorization module.

* * *

# 2\. Base Route

All externally exposed Identity & Authentication HTTP APIs use:

```
/api/v1/identity
```

Examples:

```
/api/v1/identity/login

/api/v1/identity/mfa/verify

/api/v1/identity/sessions

/api/v1/identity/invitations
```

Internal Identity capabilities should normally be invoked through application services/interfaces rather than through HTTP inside the modular monolith.

* * *

# 3\. API Exposure Classification

The following values are used throughout this index:

| API Exposure | Meaning |
| --- | --- |
| `PUBLIC` | Exposed through HTTP for frontend/client consumption |
| `INTERNAL` | Used only by backend modules through in-process application contracts/services |
| `BOTH` | Exposed through HTTP and also available through an internal application/service contract |

Important:

```
INTERNAL
```

does **not** mean:

```
Internal HTTP endpoint
```

in the current modular monolith.

Preferred current architecture:

```
Module
    ↓
Application Service / Port
    ↓
Identity Module
```

not:

```
Module
    ↓ HTTP
/internal/identity/...
```

* * *

# 4\. Identity API & Contract Catalogue

| # | API / Contract | Interface Type | Method | Endpoint / Contract | API Exposure | Primary Consumer | Transport | Purpose |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Login | HTTP API | `POST` | `/api/v1/identity/login` | `PUBLIC` | Frontend | HTTP/REST | Validate credentials and begin authentication |
| 2 | Verify Login MFA | HTTP API | `POST` | `/api/v1/identity/mfa/verify` | `PUBLIC` | Frontend | HTTP/REST | Verify MFA challenge during login |
| 3 | Resend Login MFA OTP | HTTP API | `POST` | `/api/v1/identity/mfa/resend` | `PUBLIC` | Frontend | HTTP/REST | Resend OTP for an active login MFA challenge |
| 4 | Refresh Access Token | HTTP API | `POST` | `/api/v1/identity/token/refresh` | `PUBLIC` | Frontend | HTTP/REST | Validate/rotate refresh token and issue a new access token |
| 5 | Logout Current Session | HTTP API | `POST` | `/api/v1/identity/logout` | `PUBLIC` | Frontend | HTTP/REST | Terminate the current authenticated session |
| 6 | Logout All Other Sessions | HTTP API | `POST` | `/api/v1/identity/logout-others` | `PUBLIC` | Frontend | HTTP/REST | Revoke every other active session for the current user |
| 7 | Logout All Sessions | HTTP API | `POST` | `/api/v1/identity/logout-all` | `PUBLIC` | Frontend | HTTP/REST | Revoke all active sessions for the current user |
| 8 | Forgot Password | HTTP API | `POST` | `/api/v1/identity/password/forgot` | `PUBLIC` | Frontend | HTTP/REST | Start the password-reset lifecycle |
| 9 | Verify Password Reset | HTTP API | `POST` | `/api/v1/identity/password/reset/verify` | `PUBLIC` | Frontend | HTTP/REST | Validate password-reset request/token and required verification |
| 10 | Reset Password | HTTP API | `POST` | `/api/v1/identity/password/reset` | `PUBLIC` | Frontend | HTTP/REST | Set a new password through the recovery flow |
| 11 | Change Password | HTTP API | `POST` | `/api/v1/identity/password/change` | `PUBLIC` | Frontend | HTTP/REST | Change password for an authenticated user |
| 12 | Validate Invitation | HTTP API | `GET` | `/api/v1/identity/invitations/{token}/validate` | `PUBLIC` | Frontend | HTTP/REST | Validate invitation link before password setup |
| 13 | Accept Invitation / Set Password | HTTP API | `POST` | `/api/v1/identity/invitations/accept` | `PUBLIC` | Frontend | HTTP/REST | Establish initial credentials for an invited user |
| 14 | Verify Activation MFA | HTTP API | `POST` | `/api/v1/identity/activation/mfa/verify` | `PUBLIC` | Frontend | HTTP/REST | Verify activation MFA and transition eligible user to `ACTIVE` |
| 15 | Resend Activation MFA | HTTP API | `POST` | `/api/v1/identity/activation/mfa/resend` | `PUBLIC` | Frontend | HTTP/REST | Resend activation MFA OTP |
| 16 | Send User Invitation | HTTP API + Application Service | `POST` | `/api/v1/identity/invitations` | `BOTH` | Frontend / Backend Modules | HTTP/REST externally; In-Process internally | Create and send an invitation after Authorization validation |
| 17 | Resend User Invitation | HTTP API + Application Service | `POST` | `/api/v1/identity/invitations/{invitationId}/resend` | `BOTH` | Frontend / Backend Modules | HTTP/REST externally; In-Process internally | Resend an outstanding invitation |
| 18 | Revoke User Invitation | HTTP API + Application Service | `POST` | `/api/v1/identity/invitations/{invitationId}/revoke` | `BOTH` | Frontend / Backend Modules | HTTP/REST externally; In-Process internally | Revoke an outstanding invitation |
| 19 | Get Current User Identity Context | HTTP API | `GET` | `/api/v1/identity/me` | `PUBLIC` | Frontend | HTTP/REST | Return authenticated Identity/session context for the current user |
| 20 | List Active Sessions | HTTP API | `GET` | `/api/v1/identity/sessions` | `PUBLIC` | Frontend | HTTP/REST | Return current user's active sessions |
| 21 | Revoke Session | HTTP API + Application Service | `DELETE` | `/api/v1/identity/sessions/{sessionId}` | `BOTH` | Frontend / Backend Security Workflows | HTTP/REST externally; In-Process internally | Revoke a selected session (self-service HTTP only this release; cross-user administrative interface deferred — 3.5.1.0, 15 October 2026) |
| 22 | List Recognized Devices | HTTP API | `GET` | `/api/v1/identity/devices` | `PUBLIC` | Frontend | HTTP/REST | Return recognized devices for the current user |
| 23 | Revoke Device | HTTP API + Application Service | `DELETE` | `/api/v1/identity/devices/{deviceId}` | `BOTH` | Frontend / Backend Security Workflows | HTTP/REST externally; In-Process internally | Revoke a recognized device and associated security state (self-service HTTP only this release; cross-user administrative interface deferred — 3.5.1.0, 15 October 2026) |
| 24 | List User Invitations | HTTP API | `GET` | `/api/v1/identity/invitations` | `PUBLIC` | Frontend | HTTP/REST | Return the invitations the caller may see, paged and filtered |
| 25 | Get User Invitation | HTTP API | `GET` | `/api/v1/identity/invitations/{invitationId}` | `PUBLIC` | Frontend | HTTP/REST | Return one invitation's detail and lifecycle state |
| 26 | Get Password Policy | HTTP API | `GET` | `/api/v1/identity/password-policy` | `PUBLIC` | Frontend | HTTP/REST | Return the active password policy for client-side guidance (pre-authentication) |
| 27 | Get Identity Configuration Metadata | HTTP API | `GET` | `/api/v1/identity/configuration` | `PUBLIC` | Frontend | HTTP/REST | Return Identity configuration metadata the frontend needs |
| 28 | Validate Authenticated Session | Application Contract | — | `SessionPolicyEvaluator` / Identity session validation service | `INTERNAL` | Middleware / Backend Modules | In-Process | Determine whether authenticated session remains valid |
| 29 | Build Authenticated Principal | Application Contract | — | `AuthenticatedPrincipalBuilder` | `INTERNAL` | Authentication Middleware / Authorization | In-Process | Build normalized authenticated principal from validated Identity/session state |
| 30 | Request Step-Up MFA | HTTP API | `POST` | `/api/v1/identity/step-up/mfa/challenge` | `PUBLIC` | Frontend | HTTP/REST | Create a step-up MFA challenge bound to the authenticated session and send the OTP by email (also the resend) |
| 31 | Verify Step-Up MFA | HTTP API | `POST` | `/api/v1/identity/step-up/mfa/verify` | `PUBLIC` | Frontend | HTTP/REST | Verify the step-up code and set the session MFA time so the Authorization step-up check passes |

* * *

# 5\. Authentication APIs

```
POST /api/v1/identity/login

POST /api/v1/identity/mfa/verify

POST /api/v1/identity/mfa/resend

POST /api/v1/identity/token/refresh

POST /api/v1/identity/logout

POST /api/v1/identity/logout-others

POST /api/v1/identity/logout-all

POST /api/v1/identity/step-up/mfa/challenge

POST /api/v1/identity/step-up/mfa/verify
```

* * *

# 6\. Password APIs

```
POST /api/v1/identity/password/forgot

POST /api/v1/identity/password/reset/verify

POST /api/v1/identity/password/reset

POST /api/v1/identity/password/change

GET /api/v1/identity/password-policy
```

* * *

# 7\. Invitation & Activation APIs

```
GET  /api/v1/identity/invitations/{token}/validate

POST /api/v1/identity/invitations/accept

POST /api/v1/identity/activation/mfa/verify

POST /api/v1/identity/activation/mfa/resend

POST /api/v1/identity/invitations

POST /api/v1/identity/invitations/{invitationId}/resend

POST /api/v1/identity/invitations/{invitationId}/revoke

GET /api/v1/identity/invitations

GET /api/v1/identity/invitations/{invitationId}
```

Invitation management and invitation acceptance are intentionally owned by Identity because Identity owns:

```
Invitation token lifecycle

User onboarding state

Initial password establishment

Activation MFA
```

Authorization remains responsible for validating requested role(s) and scope(s).

* * *

# 8\. Session & Device APIs

```
GET    /api/v1/identity/me

GET    /api/v1/identity/sessions

DELETE /api/v1/identity/sessions/{sessionId}

GET    /api/v1/identity/devices

DELETE /api/v1/identity/devices/{deviceId}

GET /api/v1/identity/configuration
```

* * *

# 9\. Internal Identity Contracts

The following Identity capabilities are not frontend HTTP APIs in the current modular monolith.

## 9.1 Validate Authenticated Session

Conceptually:

```
SessionPolicyEvaluator
```

or an equivalent application service.

Purpose:

```
Validate session status

Validate idle timeout

Validate absolute timeout

Validate credential version

Validate device/session security state
```

Consumers:

```
Authentication Middleware

Backend Modules

Authorization boundary
```

Transport:

```
In-Process
```

* * *

## 9.2 Build Authenticated Principal

Conceptually:

```
AuthenticatedPrincipalBuilder
```

Purpose:

```
Validated Identity User
        +
Validated Session
        +
Authentication Context
        ↓
AuthenticatedPrincipal
```

Consumer:

```
Authorization
```

The principal identifies the authenticated actor but does not contain authoritative role/permission decisions.

* * *

# 10\. Pre-Authentication HTTP APIs

The following HTTP APIs do not require a normal authenticated access token:

```
POST /api/v1/identity/login

POST /api/v1/identity/mfa/verify

POST /api/v1/identity/mfa/resend

POST /api/v1/identity/token/refresh

POST /api/v1/identity/password/forgot

POST /api/v1/identity/password/reset/verify

POST /api/v1/identity/password/reset

GET  /api/v1/identity/invitations/{token}/validate

POST /api/v1/identity/invitations/accept

POST /api/v1/identity/activation/mfa/verify

POST /api/v1/identity/activation/mfa/resend

GET /api/v1/identity/password-policy
```

They remain protected through applicable controls such as:

```
Token/challenge validation

Expiry checks

Single-use rules

Attempt limits

Rate limiting

Supersession

Security audit
```

* * *

# 11\. Authenticated HTTP APIs

```
POST /api/v1/identity/logout

POST /api/v1/identity/logout-others

POST /api/v1/identity/logout-all

POST /api/v1/identity/password/change

POST /api/v1/identity/invitations

POST /api/v1/identity/invitations/{invitationId}/resend

POST /api/v1/identity/invitations/{invitationId}/revoke

GET /api/v1/identity/me

GET /api/v1/identity/sessions

DELETE /api/v1/identity/sessions/{sessionId}

GET /api/v1/identity/devices

DELETE /api/v1/identity/devices/{deviceId}

GET /api/v1/identity/invitations

GET /api/v1/identity/invitations/{invitationId}

GET /api/v1/identity/configuration

POST /api/v1/identity/step-up/mfa/challenge

POST /api/v1/identity/step-up/mfa/verify
```

Some authenticated Identity APIs additionally require Authorization.

* * *

# 12\. Identity → Authorization Integration

Identity must call Authorization for operations such as:

```
Send User Invitation
        ↓
Validate inviter permission

Requested Role(s)
        ↓
Validate actor may assign target role(s)

Requested Scope(s)
        ↓
Validate actor may assign those scopes
```

Conceptually:

```
Identity InvitationService
        ↓
AuthorizationPort
        ↓
AuthorizationService
```

Identity must not directly query:

```
roles

permissions

role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules
```

* * *

# 13\. Internal vs Public Invocation Rule

For a capability marked:

```
BOTH
```

the frontend uses:

```
HTTP/REST
```

while backend modules should use:

```
In-Process Application Service / Port
```

Example:

```
Frontend
    ↓ HTTP
POST /identity/invitations
    ↓
InvitationService
```

while:

```
Backend Module
    ↓
InvitationService / Identity Port
```

Backend modules should not call the application's own HTTP endpoint internally.

* * *

# 14\. Step-Up MFA

Where an authenticated Identity administrative action is protected by a permission with:

```
requires_step_up_mfa = true
```

the flow is:

```
Authenticated User
        ↓
Authorization succeeds
        ↓
Step-up MFA required
        ↓
Identity checks MFA freshness
        ↓
Fresh?
   ├── Yes → continue
   └── No  → 403 / 2009 (step-up MFA required)
```

When the session's MFA is not fresh, Authorization returns `403 / 2009`. The client then calls 3.5.1.28 Request Step-Up MFA (`POST /api/v1/identity/step-up/mfa/challenge`) followed by 3.5.1.29 Verify Step-Up MFA (`POST /api/v1/identity/step-up/mfa/verify`), and then retries the original operation with the same access token. Neither step-up API returns `2009`.

MFA does not grant Authorization.

* * *

# 15\. Standard HTTP Response Contract

All Identity HTTP APIs follow the platform-wide success and failure response contracts.

## Success Response

```json
{
  "httpStatus": 200,
  "message": "Operation completed successfully",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": {}
}
```

For paginated list endpoints:

```json
{
  "httpStatus": 200,
  "message": "Operation completed successfully",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 137
  }
}
```

The controller returns the endpoint response DTO or array.

The global:

```
SuccessResponseInterceptor
```

creates the HTTP success envelope.

The endpoint-specific success message is defined through:

```
@SuccessMessage(...)
```

Frontend/client logic must not branch on the human-readable `message`.

* * *

## Failure Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1001",
  "message": "Authentication failed",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": []
}
```

Validation errors use:

```
appCode = "0001"
```

and return the individual validation messages inside:

```
data[]
```

All other errors return:

```
"data": []
```

The global:

```
GlobalExceptionFilter
```

creates the HTTP failure envelope.

Frontend/client logic should branch on:

```
httpStatus
+
appCode
```

rather than parsing `message`.

* * *

# 16\. API Message and Frontend Localization Contract

Application error codes are the stable client-facing contract used for:

```text
Frontend Decision-Making

Error Handling

Localization

User-Facing Messaging
```

Example:

```
API:

appCode = 1001
message = Authentication failed
```

Frontend:

```
en.json
1001 = Invalid email or password

hi.json
1001 = <Hindi localized equivalent>
```

The API:

```
message
```

is intended for:

```
Developers

API Consumers

Swagger / OpenAPI

Integration Testing

Operational Troubleshooting
```

and must not be treated as the user-interface localization source.

However, API messages remain externally observable.

Therefore they must never expose security-sensitive information that the corresponding public `appCode` intentionally hides.

For example:

```
UNKNOWN_IDENTIFIER
INVALID_CREDENTIALS
ACCOUNT_LOCKED
ACCOUNT_SUSPENDED
```

may all map externally to:

```
401
appCode = 1001
message = Authentication failed
```

while the detailed failure reason remains internal.

* * *

# 17\. Authentication Error Disclosure Policy

Pre-authentication Identity APIs must not expose internal security failure reasons when doing so would reveal account existence or sensitive account state.

Internal reasons may remain detailed for:

```text
Operational security decisions

Login-attempt history

Audit events

Security telemetry

Troubleshooting
```

but the external API response may intentionally collapse multiple internal reasons into one safe:

```
HTTP status
+
appCode
+
generic message
```

Example:

```
Internal:
INVALID_CREDENTIALS
UNKNOWN_IDENTIFIER

External:
401 Unauthorized
same public appCode
"Invalid email or password"
```

This prevents account enumeration.

Therefore:

```
Internal Failure Reason
        ≠
Mandatory One-to-One Public appCode
```

Public error codes must represent only distinctions the client is allowed and required to act upon.

* * *

# 18\. Token Transport Policy

Token semantics are Identity-owned, while token transport depends on the registered client type.

## Web Client

```text
Access Token
    → Response body
    → Stored in frontend application memory

Refresh Token
    → Secure HttpOnly SameSite cookie
```

The refresh token must not be exposed to browser JavaScript.

## Native Mobile Client

```
Access Token
    → Response body

Refresh Token
    → Response body
    → Client stores it using OS-backed secure storage
```

Examples:

```
iOS Keychain

Android Keystore / approved encrypted secure storage
```

Token transport should be determined from trusted registered-client/application context rather than trusting an arbitrary caller-provided:

```
clientType = MOBILE
```

value.

The backend must enforce which token transport is allowed for each registered client.

* * *

# 19\. Login Authentication Sequence

The normal login flow is multi-step:

```text
POST /identity/login
        ↓
Validate Identifier + Password
        ↓
Create Login MFA Challenge
        ↓
Send OTP
        ↓
loginStatus = IN_PROGRESS

POST /identity/mfa/verify
        ↓
Verify MFA
        ↓
Create Session
        ↓
Issue Access Token
        ↓
Issue Refresh Token
        ↓
loginStatus = SUCCESS
```

`POST /identity/login` does not issue final access/refresh tokens when MFA is required.

Token issuance occurs only after successful login MFA verification.

* * *

# 20\. Detailed API Specification Template

Each Identity API / contract specification should contain:

```
API / Contract Name

Purpose

Interface Type

API Exposure

Primary Consumer

Transport

HTTP Method
    → where applicable

Endpoint
    → where applicable

Application Contract / Method
    → where applicable

Authentication Requirement

Authorization Requirement

Required Permission

Applicable Scope

Step-Up MFA Requirement

Request Headers
    → HTTP only

Path Parameters
    → where applicable

Query Parameters
    → where applicable

Request Body / Input Contract

Field Validation

Business Validation

Rate Limiting
    → where applicable

Processing Flow

Entities Used

Configuration Used

Utilities / Services Used

Transaction Boundary

Success Response / Return Contract

Success Message

Error Responses / Failure Contract

Public Application Error Codes

Internal Failure Reasons
    → where applicable

Sensitive Error Disclosure Rules
    → where applicable

Cookie Behavior
    → where applicable

Token Transport
    → where applicable

Audit Events

Security Considerations

Idempotency

Concurrency Considerations

Developer Guidelines

Example Request / Invocation

Example Response / Result
```

* * *

# 21\. Final Identity Index

```
3.5.1.1  Login

3.5.1.2  Verify Login MFA

3.5.1.3  Resend Login MFA OTP

3.5.1.4  Refresh Access Token

3.5.1.5  Logout Current Session

3.5.1.6  Logout All Other Sessions

3.5.1.7  Logout All Sessions

3.5.1.8  Forgot Password

3.5.1.9  Verify Password Reset

3.5.1.10 Reset Password

3.5.1.11 Change Password

3.5.1.12 Validate Invitation

3.5.1.13 Accept Invitation / Set Password

3.5.1.14 Verify Activation MFA

3.5.1.15 Resend Activation MFA

3.5.1.16 Send User Invitation

3.5.1.17 Resend User Invitation

3.5.1.18 Revoke User Invitation

3.5.1.19 Get Current User Identity Context

3.5.1.20 List Active Sessions

3.5.1.21 Revoke Session

3.5.1.22 List Recognized Devices

3.5.1.23 Revoke Device
3.5.1.24 List User Invitations
3.5.1.25 Get User Invitation
3.5.1.26 Get Password Policy
3.5.1.27 Get Identity Configuration Metadata
3.5.1.28 Request Step-Up MFA
3.5.1.29 Verify Step-Up MFA

Internal Application Contracts

3.5.1.I1 Validate Authenticated Session

3.5.1.I2 Build Authenticated Principal

3.5.1.I3 Account Lifecycle

3.5.1.I4 Bank First User
```

* * *

# 22\. Summary

```
Identity HTTP APIs:
29 in the section 4 catalogue; 35 including the 2026-11-19, 2026-11-23 and 2026-11-24 amendments (3.5.1.30 to 3.5.1.35)

Internal Identity Contracts:
4 (3.5.1.I1 to 3.5.1.I4)

Base Route:
/api/v1/identity

Public Self-Signup:
No

Authentication:
Identity-owned

MFA:
Identity-owned

Sessions:
Identity-owned

Devices:
Identity-owned

Invitations:
Identity-owned

Role / Scope Authorization:
Authorization-owned
```

# Amendments 2026-11-19, 2026-11-23 and 2026-11-24: Web Push token registration, bank user invitations and Update My Profile

2026-11-19 (Web Push): adds two HTTP APIs, 3.5.1.30 and 3.5.1.31, so the Identity HTTP API count becomes 31 (the 29 above plus these two). Implementation status of those two: BUILT and merged into pre-dev by PR #172 (609902e), per the 3.5.0 API Implementation Status Index. Decisions and error codes 1088 to 1092 are on 3.5.1.0. 2026-11-23 (bank user invitations, PO-approved design; built and validated locally on 2026-12-05, not pushed, not deployed): adds three HTTP APIs, 3.5.1.32 to 3.5.1.34 (decisions on 3.5.4.0.1; PO rulings of 2026-12-01 in the repository record docs/decisions/2026-12-01-bank-user-invitation-rulings.md: invitations valid 48 hours, phone required, bulk cap 100 rows), so the Identity HTTP API count becomes 34 (29 + 2 + 3); internal contracts are unchanged. 2026-11-24 (Update My Profile, PO-approved, built; Jira IB-20): adds one HTTP API, 3.5.1.35, so the Identity HTTP API count becomes 35 (29 + 2 + 3 + 1); internal contracts are unchanged. Its decisions D1 to D11 and error codes 1111 and 1112 are on the 3.5.1.35 page; implementation status: see the 3.5.0 API Implementation Status Index. The Web Push APIs, the bank invitation APIs and Update My Profile are the last six rows of the table below.

| # | API | Method | Endpoint | Exposure | Consumer | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| 32 | 3.5.1.30 Register Push Token [[3.5.1.30. Register Push Token API Specification]] | `POST` | `/api/v1/identity/devices/current/push-token` | `PUBLIC` | Frontend | Register or refresh the browser's FCM Web Push token for the session's device (idempotent) |
| 33 | 3.5.1.31 Unregister Push Token [[3.5.1.31. Unregister Push Token API Specification]] | `DELETE` | `/api/v1/identity/devices/current/push-token` | `PUBLIC` | Frontend | Revoke the active push tokens of the session's device |
| 34 | 3.5.1.32 Send Bank User Invitation [[3.5.1.32. Send Bank User Invitation API Specification]] | `POST` | `/api/v1/tenants/{tenantId}/user-invitations` | `PUBLIC` | Frontend | Invite one bank user with a role and scope plan over the six bank roles. Built locally 2026-12-05 |
| 35 | 3.5.1.33 Validate Bulk Bank User Invitations [[3.5.1.33. Validate Bulk Bank User Invitations API Specification]] | `POST` | `/api/v1/tenants/{tenantId}/user-invitations/validate-bulk` | `PUBLIC` | Frontend | Check up to 100 parsed CSV rows (PO ruling G2, 2026-12-01) and report every problem per cell. Built locally 2026-12-05 |
| 36 | 3.5.1.34 Send Bulk Bank User Invitations [[3.5.1.34. Send Bulk Bank User Invitations API Specification]] | `POST` | `/api/v1/tenants/{tenantId}/user-invitations/bulk` | `PUBLIC` | Frontend | Create every invitation of a validated CSV (up to 100 rows) in one transaction, or none. Built locally 2026-12-05 |
| 37 | 3.5.1.35 Update My Profile [[3.5.1.35. Update My Profile API Specification]] | `PATCH` | `/api/v1/identity/me` | `PUBLIC` | Frontend | Edit the signed-in user's own name and phone (first, middle and last name; country code with mobile number). Self-only. Approved 2026-11-24, built |

3.5.1.30, 3.5.1.31 and 3.5.1.35 are authenticated Bearer APIs (section 11) with no permission requirement; 3.5.1.35 is self-only and edits only the caller's own name and phone. Normal logout and Revoke Session do not revoke push tokens; only Revoke Device (3.5.1.23) does.
