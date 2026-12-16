---
pageId: "62160900"
title: "3.6.1.2. User Invitations"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-11-01T19:14:46.613Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/62160900/3.6.1.2.+User+Invitations"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.2. User Invitations

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved invitation lifecycle

note05c88d93c6b4panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** The revoke-reason CHECK also allows `USER_DEACTIVATED`; an `INVITED` user with a retired credential may be re-invited; Reactivate User can restart an invitation. See "Release 1 amendment" at the end of this page. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

New tokens: 32 random bytes/base64url/SHA-256; expiry 48 hours. ACCEPTED/accepted\_at is recorded when initial password is established and user becomes REGISTERED, not after activation MFA.

Authorized resend may recover PENDING or EXPIRED invitations only for still-INVITED users with no credential or (Release 1) with a retired credential. Rotate token\_hash on the same invitation row; preserve invitation\_id, source\_id, created\_at and sent\_at, carry resend\_count, update last\_sent\_at and renew expires\_at. Old link fails immediately; no assignment provenance is moved. Cooldown 30 seconds, maximum five cumulative resends.

REVOKED/ACCEPTED/SUPERSEDED are terminal. USER.INVITE and resolved scope/step-up policy govern invitation management. Persist revocation reason and trusted actor in SQL and immutable Audit. Revoke only the source invitation’s pending Authorization/User Management plan; preserve user and history.

* * *

|  |
| --- |

# Entity: `user_invitations`

# 1\. Entity Name

`user_invitations`

* * *

# 2\. Purpose

The `user_invitations` entity manages the Identity-owned lifecycle of invitations used to onboard users to the platform.

The platform does **not support public signup**. Every user, except the initial bootstrap Super Admin, must be invited by an authorized existing user.

Invitation eligibility and the roles/scopes that an inviter is allowed to assign are determined by the **Authorization module**.

Examples of users who may be permitted to invite users under our current authorization policy include:

```
- Super Admin
- Sales Head
- Sales Manager - Bank HR Head
```

The exact permission to invite and the roles/scopes that may be assigned are not hard-coded into this entity.

When an authorized user sends an invitation:

```text
Authorization validates:
- USER.INVITE permission
- requested role assignment(s)
- requested authorization scope(s)
        ↓
User record created / resolved
        ↓
Authorization creates pending role assignment(s)
        ↓
Identity invitation created
        ↓
Activation email sent
        ↓
User opens activation link
        ↓
Invitation token validated
        ↓
User creates initial password
        ↓
User status = REGISTERED
        ↓
Activation MFA
        ↓
MFA verified
        ↓
User status = ACTIVE
        ↓
Authorization activates eligible pending role assignment(s)
```

The `user_invitations` entity owns the invitation and activation-link lifecycle only.

It does **not** own:

- Roles

- Permissions

- Tenant authorization

- Region authorization

- Branch authorization

- Permanent or pending role assignments

Those concerns belong to the Authorization module.

The entity provides the security state necessary to determine whether an activation link is:

- Valid

- Expired

- Already accepted

- Revoked

- Superseded

The actual invitation token must **never be stored in plaintext**.

* * *

# 3\. Table Definition

| **Property Name** | **Datatype** | **Size** | **Primary Key** | **Auto Increment** | **Foreign Key** | **Unique** | **Nullable** | **Default Value** | **Description** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `invitation_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the invitation |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | User for whom the invitation was created |
| `invited_by_user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | Authorized user who initiated the invitation |
| `token_hash` | `VARBINARY` | 32 bytes\* | No | No | — | Yes | No | — | Cryptographic hash of the random invitation token |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `PENDING` | Current invitation lifecycle status |
| `sent_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the invitation was initially sent |
| `expires_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | UTC timestamp after which the invitation cannot be used |
| `accepted_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the invitation was successfully accepted |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the invitation was explicitly revoked |
| `resend_count` | `INT` | 4 bytes | No | No | — | No | No | `0` | Number of times the invitation has been resent |
| `last_sent_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the invitation email was most recently sent |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlation identifier linking the operation to audit/events |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the invitation record was created |
| revoke\_reason | VARCHAR | 50 | No | No | — | No | Yes | NULL | Controlled Identity invitation revoke reason; NULL before revocation. CHECK values: USER\_CANCELLED, WRONG\_EMAIL, ROLE\_CHANGED, TENANT\_CHANGED, SECURITY\_POLICY, SUPERSEDED and (Release 1) USER\_DEACTIVATED. |
| revoked\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | users.user\_id | No | Yes | NULL | Trusted revoking actor; preserve original on replay |
| updated\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | Latest committed lifecycle or same-row resend update; UTC |

- Assuming SHA-256 for a high-entropy random invitation token. The exact cryptographic construction should be defined by the platform security standard.

* * *

# 4\. Example Records

| **invitation\_id** | **user\_id** | **invited\_by\_user\_id** | **status** | **sent\_at** | **expires\_at** | **accepted\_at** | **resend\_count** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `A100...0001` | `U200...0001` | `U100...0001` | `ACCEPTED` | `2026-09-01 08:00:00.000` | `2026-09-03 08:00:00.000` | `2026-09-01 08:35:22.310` | 0 |
| `A100...0002` | `U200...0002` | `U200...0001` | `PENDING` | `2026-09-07 06:00:00.000` | `2026-09-09 06:00:00.000` | NULL | 1 |
| `A100...0003` | `U300...0001` | `U200...0005` | `EXPIRED` | `2026-08-20 05:30:00.000` | `2026-08-22 05:30:00.000` | NULL | 0 |
| `A100...0004` | `U300...0002` | `U300...0001` | `REVOKED` | `2026-09-05 10:00:00.000` | `2026-09-07 10:00:00.000` | NULL | 0 |

`token_hash` is deliberately omitted from documentation examples because security-sensitive token material should not be routinely copied into documentation, logs, or test screenshots.

* * *

# 5\. Invitation Status Values

Recommended statuses:

```
PENDING
ACCEPTED
EXPIRED
REVOKED
SUPERSEDED
```

### `PENDING`

Invitation has been created and remains eligible for activation.

### `ACCEPTED`

The invitation has been successfully consumed as part of account activation.

An accepted invitation cannot be reused.

### `EXPIRED`

The current time has passed `expires_at`.

An expired invitation cannot be used for account activation.

### `REVOKED`

An authorized user or security process explicitly invalidated the invitation.

Example:

```
HR Admin invites incorrect email
        ↓
Invitation revoked
```

### `SUPERSEDED`

The invitation has been replaced by a newer invitation/token.

This is particularly useful if your resend implementation generates a **new activation token** rather than continuing to use the original one.

* * *

# 6\. Invitation Lifecycle

Normal lifecycle:

```
Invitation Created
       ↓
PENDING
       ↓
Email Sent
       ↓
User Opens Link
       ↓
Token Validated
       ↓
Initial Password Created
       ↓
Invitation = ACCEPTED
User = REGISTERED
       ↓
Activation MFA
       ↓
MFA Verified
       ↓
User = ACTIVE
       ↓
Authorization activates eligible pending role assignment(s)
```

An invitation is therefore considered consumed once the invited user successfully establishes the initial credential.

MFA completion controls the user's transition from:

```
REGISTERED
    ↓
ACTIVE
```

and does not keep the already-consumed invitation in `PENDING`.

Expiry:

```
PENDING
   ↓
expires_at reached
   ↓
EXPIRED
```

Administrative revocation:

```
PENDING
   ↓
Authorized User Revokes
   ↓
REVOKED
```

Replacement:

```
Old Invitation
     ↓
SUPERSEDED

New Invitation
     ↓
PENDING
```

* * *

# 7\. Invitation Token Design

The activation email should contain a cryptographically secure, unpredictable token.

Conceptually:

```
Generate cryptographically secure random token

                ↓

Send RAW token in activation URL

                ↓

Store only cryptographic hash in SQL
```

Example conceptual URL:

```
https://<platform>/activate?token=<secure-random-token>
```

The database contains only:

```
HASH(token)
```

When the activation link is opened:

```
Token received
      ↓
Hash received token
      ↓
Find/compare against stored hash
      ↓
Validate invitation state
      ↓
Proceed only if valid
```

The raw activation token must never be persisted in:

```
Database

Application logs

Audit events

Telemetry

Error messages
```

* * *

# 8\. Invitation Validation

A valid invitation must satisfy **all** applicable conditions:

```
Invitation exists

status = PENDING

Current UTC time < expires_at

Token matches

Invitation has not been accepted

Invitation has not been revoked

Invitation has not been superseded

Associated user remains eligible for activation
```

Token validation alone is **not sufficient**.

* * *

# 9\. Resend Behaviour

Resending an invitation needs an explicit security policy.

Recommended approach:

```
Resend requested
      ↓
Validate invitation/user
      ↓
Apply resend throttling
      ↓
Invalidate/supersede previous activation token
      ↓
Generate new secure token
      ↓
Create/update invitation state
      ↓
Send new email
      ↓
Audit event
```

The previous activation link should no longer work once a replacement token becomes active.

`resend_count` should be incremented and `last_sent_at` updated.

Maximum resend frequency and maximum resend attempts should be configuration-driven.

* * *

# 10\. Authorization Context

The Identity invitation does \*\*not\*\* store role, permission, tenant, region, branch, or other authorization scope directly.

Authorization intent is maintained by the Authorization module.

For example:

```
Eligible Super Admin
        ↓
Requests invitation for
Bank HR Head
        ↓
Tenant = Bank A
```

The workflow is:

```
Invitation Request
        ↓
Authorization validates:
- Actor has USER.INVITE
- Actor may assign BANK_HR_HEAD
- Actor may assign the requested tenant scope
        ↓
Authorization creates pending role assignment
        ↓
Identity creates user invitation
```

Conceptually:

```
Identity

Invitation I100
User U200
Invited By U100
Status PENDING

Authorization

Pending Assignment A100
User U200
Role BANK_HR_HEAD
Scope OWN_TENANT
Tenant BANK_A
Source Invitation I100
```

A single invitation may be associated with more than one requested Authorization assignment.

For example:

```
User U300

Assignment 1:
BANK_BOARD_DIRECTOR
Tenant = BANK_A

Assignment 2:
BANK_REGIONAL_MANAGER
Tenant = BANK_A
Region = WEST
```

Therefore `user_invitations` must not contain a single:

```
role_id
```

or a single authorization scope.

The invitation is a temporary Identity security artifact.

The Authorization module is the authoritative source for:

- Roles

- Permissions

- User-role assignments

- Tenant scopes

- Region scopes

- Branch scopes

- Platform scopes

- Assignable-role policies

* * *

# 11\. Important Constraints

### Token uniqueness

```
UNIQUE (token_hash)
```

No two active invitations should share the same activation token.

### Expiry

Application logic must ensure:

```
expires_at > sent_at
```

when an invitation is created.

A database check constraint can additionally enforce this invariant where appropriate.

### Accepted invitation

When:

```
status = ACCEPTED
```

then:

```
accepted_at IS NOT NULL
```

should be enforced by application logic and preferably by a suitable database constraint.

* * *

# 12\. Recommended Indexes

Primary invitation lookup:

```
CREATE UNIQUE INDEX UX_user_invitations_token_hash
ON user_invitations(token_hash);
```

User invitation history:

```
CREATE INDEX IX_user_invitations_user_id
ON user_invitations(user_id);
```

Inviter history:

```
CREATE INDEX IX_user_invitations_invited_by_user_id
ON user_invitations(invited_by_user_id);
```

Pending/expiry processing may benefit from:

```
CREATE INDEX IX_user_invitations_status_expires_at
ON user_invitations(status, expires_at);
```

User invitation status may benefit from:

```
CREATE INDEX IX_user_invitations_user_status
ON user_invitations(user_id, status);
```

Final indexes should be validated against actual production query patterns.

* * *

# 13\. Audit Requirements

All significant invitation actions must create audit events in Cosmos DB.

Recommended events:

```
USER_INVITATION_CREATED

USER_INVITATION_SENT

USER_INVITATION_RESENT

USER_INVITATION_OPENED

USER_INVITATION_VALIDATED

USER_INVITATION_VALIDATION_FAILED

USER_INVITATION_EXPIRED

USER_INVITATION_REVOKED

USER_INVITATION_ACCEPTED
```

Audit context should include where applicable:

```
invitation_id

user_id

invited_by_user_id

timestamp

session_id

device_id

IP address

location

correlation_id

result

failure reason
```

Role assignments and authorization scopes associated with the invitation should be audited separately by the Authorization module.

For example:

```
IDENTITY.USER_INVITATION_CREATED

AUTHORIZATION.ROLE_ASSIGNMENT_REQUESTED
AUTHORIZATION.ROLE_ASSIGNED
```

Both flows can be correlated using:

```
correlation_id
```

and the relevant source/reference identifiers.

This is an important separation: Identity audit describes the **invitation**, Authorization audit describes the **authority being granted**.

Never include:

```
Raw invitation token
```

in the audit document.

* * *

# 14\. Security Classification

| **Property** | **Classification** |
| --- | --- |
| `invitation_id` | Internal |
| `user_id` | Internal |
| `invited_by_user_id` | Internal / Audit |
| `token_hash` | Restricted / Security |
| `status` | Internal / Security |
| `sent_at` | Internal / Audit |
| `expires_at` | Internal / Security |
| `accepted_at` | Internal / Audit |
| `revoked_at` | Internal / Audit |
| `resend_count` | Internal / Security |
| `last_sent_at` | Internal / Security |
| `correlation_id` | Internal / Observability |
| `created_at` | Internal / Audit |

`token_hash` should receive particularly restrictive handling even though it is not the raw token.

* * *

# 15\. Developer Guidelines

### 15.1 Never store raw invitation tokens

Only store a cryptographic hash/verifier.

Never write the raw token to:

```
SQL
Cosmos DB
Logs
Application Insights
Tracing
Exception messages
Analytics
```

* * *

### 15.2 Invitation tokens must be cryptographically random

Do not construct tokens from:

```
user_id

email

timestamp

invitation_id

sequential numbers
```

Use a cryptographically secure random generator.

* * *

### 15.3 Invitation must be single-use

Once successfully accepted:

```
status = ACCEPTED
accepted_at = current UTC timestamp
```

Any subsequent use must fail.

* * *

### 15.4 Expiry must always be validated server-side

Never rely on the frontend to determine whether an invitation has expired.

Backend validation must compare:

```
current UTC time
      vs
expires_at
```

* * *

### 15.5 Authorization must be checked before creating an invitation

Authentication alone does not authorize a user to invite another user.

Before creating an invitation, the backend must ask the Authorization module to verify:

```text
Does the actor have USER.INVITE?
        ↓
Can the actor assign the requested role(s)?
        ↓
Can the actor assign those role(s) within the requested scope(s)?
```

All checks must succeed before Identity creates the invitation.

For example:

```
Actor:
BANK_HR_HEAD

Requested Role:
BANK_BRANCH_MANAGER

Requested Tenant:
BANK_A
```

Authorization may evaluate:

```
USER.INVITE
    → ALLOW

Can assign BANK_BRANCH_MANAGER
    → ALLOW

Requested tenant == actor's permitted tenant
    → ALLOW
```

Only then should the Identity invitation be created.

Identity must not hard-code role hierarchy or assignable-role rules.

* * *

### 15.6 Never trust requested authorization assignments from the frontend

A client may request role and scope assignments as part of the invitation use case, but those values are untrusted input.

For example, a malicious client could attempt to request:

```text
Role:
SUPER_ADMIN

Scope:
PLATFORM
```

The backend must send the requested assignment(s) to the Authorization module for validation.

Authorization must determine:

- Whether the actor may invite users

- Whether the actor may assign each requested role

- Whether the requested scope is valid

- Whether the actor has authority over that scope

- Whether the target user is eligible for the requested assignment

Identity must not independently trust or persist client-supplied authorization configuration.

* * *

### 15.7 Do not activate the account merely because the invitation was consumed

Opening the invitation link proves only possession of the invitation token.

Our activation flow requires:

```text
Valid Invitation
      ↓
Initial Password Creation
      ↓
Invitation = ACCEPTED
User = REGISTERED
      ↓
Activation MFA
      ↓
MFA Verification
      ↓
User = ACTIVE
```

Therefore:

```
Invitation ACCEPTED
```

does not mean:

```
User ACTIVE
```

Only after successful activation MFA should:

```
users.status = ACTIVE
```

be applied.

Eligible pending Authorization role assignment(s) should then be activated according to the Authorization workflow.

* * *

### 15.8 Use generic errors for invalid activation links

Avoid exposing unnecessary details such as:

```
"This email exists but your invitation was revoked."
```

Prefer a controlled message such as:

```
This activation link is invalid or has expired.
```

Detailed failure reason belongs in internal audit/security telemetry.

* * *

### 15.9 Resend must be rate-limited

Attackers must not be able to repeatedly trigger invitation emails.

Apply:

```
Resend cooldown

Maximum resend attempts

IP/user/invitation rate limits
```

as appropriate.

* * *

### 15.10 Use UTC

All timestamps must be stored in UTC.

Use:

```
SYSUTCDATETIME()
```

where database-generated timestamps are appropriate.

* * *

### 15.11 Do not physically delete invitation history

Avoid:

```sql
DELETE FROM user_invitations
```

for normal lifecycle operations.

Use:

```
ACCEPTED
EXPIRED
REVOKED
SUPERSEDED
```

so historical onboarding activity remains traceable.

Retention/deletion required by an approved privacy or data-retention policy should be handled separately.

* * *

### 15.12 Invitation acceptance must be atomic

The critical activation operation should prevent two concurrent requests from consuming the same invitation.

Conceptually:

```
Validate invitation
       ↓
Mark invitation consumed
       ↓
Complete required account transition
```

Concurrency controls/transactions must ensure:

```
One invitation
       ↓
One successful consumption
```

not two.

* * *

### 15.13 Do not store or derive permanent authorization from invitation records

`user_invitations` must not be treated as an authorization source.

The invitation answers:

```text
Who is being invited?
Who invited them?
Is the activation invitation still valid?
```

It does not answer:

```
What roles does the user have?
What permissions do those roles grant?
For which tenant does the role apply?
For which region or branch does it apply?
```

Pending and permanent authorization assignments belong exclusively to the Authorization module.

After successful account activation, Authorization transitions the relevant eligible pending role assignment(s) into their active state.

Identity must not reconstruct authorization later by reading historical invitation records.

* * *

# 16\. Entity Relationships

Within Identity:

```
users
                      │
             ┌────────┴────────┐
             │                 │
             │ user_id         │ invited_by_user_id
             ▼                 ▼
                user_invitations
```

Cross-module relationship:

```
Identity Module                   Authorization Module

user_invitations
       │
       │ invitation_id / source reference
       ▼
                               pending user-role assignment(s)
                                      │
                                      ├── role
                                      │
                                      └── authorization scope
```

The exact Authorization entities are documented separately.

An Identity invitation answers:

```
Who is being invited?

Who initiated the invitation?

Is the invitation token still valid?

Has the invitation been accepted?

Has it expired, been revoked, or been superseded?
```

Authorization answers:

```
Which role(s) are being assigned?

Which permissions do those roles provide?

At what tenant/region/branch/platform scope do they apply?

Was the inviter authorized to assign them?
```

* * *

# 17\. Entity Summary

```
Entity:
user_invitations

Purpose:
Securely manage invite-only user onboarding and activation-link lifecycle.

Primary Key:
invitation_id

User:
user_id

Inviter:
invited_by_user_id

Stores Role:
No

Stores Permissions:
No

Stores Tenant Authorization Scope:
No

Supports Multiple Intended Roles:
Yes — through Authorization module

Authorization Assignment Owner:
Authorization module

Raw Invitation Token Stored:
No

Token Hash Stored:
Yes

Single Use:
Yes

Expiry Required:
Yes

Resend Supported:
Yes

Revocation Supported:
Yes

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> **An invitation is a temporary, single-use Identity security artifact that allows a user to begin account activation. Roles, permissions, and authorization scopes associated with that onboarding request are owned independently by the Authorization module and must never be derived permanently from the invitation record.**

## Revocation migration and historical rows

The schema additions above describe the current required model. Claude reports the corresponding migrations implemented; confirm deployment separately. Existing historical actor/reason values must remain NULL if no authoritative source exists; do not fabricate provenance. New user-initiated revocations populate both fields. Same-row resends advance updated\_at while retaining invitation identity and pending source plans.

## Department intent and compatibility

Do not add a second department field or client JSON payload to user\_invitations in this slice. Internal Sales/Support Department intent is stored in the owning pending user\_business\_profiles.department\_id; the source invitation ties the reporting plan to Identity. Activation revalidates current Department/mappings. Old invitations without required phone/department require explicit preflight/backfill or a reviewed compatibility path before exposure; do not fabricate values. Bank employment context is deferred.

## Current inviter, employee-code and lifecycle boundary

Sales Executives are never invitation actors, including Bank HR invitations. Eligible Super Admin/Head/Manager/Bank HR follow current permission, delegation and resource policy. Any earlier Executive→Bank HR example is superseded. Bank invitation execution remains unavailable until Tenant Management exists.

user\_invitations retains its invitation lifecycle; do not add employee\_code or a second account status to this table. User Management creates/reuses the internal profile and stable code in the Send transaction. Revoke/expiry do not change users.status to INACTIVE. Account state stays INVITED until Accept, then REGISTERED until activation.

# Release 1 amendment —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

```sql
-- migration <timestamp>_r1_user_lifecycle (append-only)
ALTER TABLE dbo.user_invitations DROP CONSTRAINT CK_user_invitations_revoke_reason;
ALTER TABLE dbo.user_invitations ADD CONSTRAINT CK_user_invitations_revoke_reason
  CHECK (revoke_reason IS NULL OR revoke_reason IN
    ('USER_CANCELLED','WRONG_EMAIL','ROLE_CHANGED','TENANT_CHANGED','SECURITY_POLICY','SUPERSEDED','USER_DEACTIVATED'));
```

- **Deactivating an INVITED user** moves its `PENDING`/`EXPIRED` invitation to `REVOKED` with `revoke_reason = USER_DEACTIVATED`. Deactivating a `REGISTERED` user keeps its `ACCEPTED` invitation as history.

- **Invitation restart** (3.5.1.I3 `restartInvitation`, Reactivate User mode INVITATION\_RESTART, only while `activated_at` is empty): a new invitation is created through supersede-and-create, with a new token, the normal expiry and `resend_count = 0`. Earlier invitation rows are kept as history.

- **Moving a pending invitee** when its manager is deactivated does not modify the invitation. Its token stays valid only under the normal rules (unexpired, single use, superseded by a resend or a new invitation, revoked by a revoke). `invited_by_user_id` is history only and grants no manager authority; the invitee's manager is taken only from the current `PENDING` reporting line.

- **Re-inviting.** An `INVITED` user with no credential, or with a retired credential, may be re-invited, resent or revoked. Accept Invitation replaces a retired credential by compare-and-set and archives it with `INVITATION_RESTART`.

- **Activation** resolves the newest `ACCEPTED` invitation; `activated_at` is written only when it is empty.

- New constant: `IDENTITY_INVITATION_REVOKE_REASON.USER_DEACTIVATED`.

## Bank first-user invitation: target\_tenant\_id (Active Clients) - column built 2026-11-01 (slice 2); writer built (slice 3)

**Built locally on feat/active-clients: the column, its foreign key and the filtered index in slice 2 (commits d54af62 and 84590bd), and BankFirstUserInvitationService, the only writer of the column, with the 409 / 4128 rule below in slice 3 (commit 0040c56). Not pushed, not deployed, GitHub CI not run.** Source: docs/decisions/2026-11-01-active-clients.md (A13, A15, A17, Data model, Build log: slice 2 and slice 3), ADR-0066; PO-approved 2026-11-01. Migration 20261101120000\_external\_tenant\_gate (append-only; disposable database only). Every row created before slice 3 is NULL, and the gated Identity flows read the column as built. Evidence: local validation only.

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| target\_tenant\_id | UNIQUEIDENTIFIER | NULL (new); FK user\_invitations\_target\_tenant\_id\_fkey to tenants(tenant\_id), NO ACTION | The bank a Bank HR Head invitation is for. Existing rows stay NULL. Written only by BankFirstUserInvitationService (BANK\_FIRST\_USER\_PORT, 3.5.1.I4); every other invitation path leaves it NULL. The FK is NO ACTION as the existing cross-module FKs (for example sales\_prospects.tenant\_id). |

Index (built in slice 2, filtered): IX\_user\_invitations\_target\_tenant (target\_tenant\_id, created\_at DESC) INCLUDE (user\_id, status, expires\_at, resend\_count, last\_sent\_at, invited\_by\_user\_id) WHERE target\_tenant\_id IS NOT NULL.

Rules the column supports: one Bank HR Head per bank (a new invitation is refused with 409 / 4128 while the bank has a PENDING, unexpired invitation or a first user whose status is ACTIVE; an expired, revoked or superseded invitation allows a new one). The invitation is the bank's first-user fact: Identity never reads tenants and users has no tenant column. Accept Invitation and Verify Activation MFA answer the existing invitation-unavailable outcome while the target tenant is not ACTIVE (the invitation stays PENDING). A resend rotates the token and keeps target\_tenant\_id. A purpose marker BANK\_FIRST\_USER travels in audit metadata only (no column).

Not changed: users (no tenant column; membership stays the Authorization assignment scope), user\_business\_profiles (a bank user gets none, default D9 of the Active Clients record, unverified), the assignment tables, notification tables.
