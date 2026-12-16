---
pageId: "61964292"
title: "3.6.1.1. Users"
spaceKey: "MIDAS"
version: 16
lastModified: "2026-11-19T05:42:55.608Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/61964292/3.6.1.1.+Users"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.1. Users

> **Info**
>
> Approved create-user amendment — 2026-10-17

|  |
| --- |

# Entity: `users`

## 1\. Entity Name

`users`

* * *

## 2\. Purpose

The `users` entity is the central master record for every human user who can access the platform.

It stores the user's core identity and profile information, but it deliberately does **not** store authentication secrets, roles, sessions, MFA OTPs, refresh tokens, or device details.

Those concerns are maintained in separate entities to preserve separation of responsibilities and improve security.

The `users` table represents:

```
Who the user is
```

rather than:

```
How the user authenticates
What permissions the user has
Which devices the user uses
Which sessions are active
```

Examples of users include:

### Internal Users

```
- Super Admin
- Sales Head
- Sales Manager
- Sales Executive
- Platform Support
```

### External / Bank Users

```
- Bank HR Head
- Bank Tech Admin
- Bank Board of Director
- Bank Regional Manager
- Bank Branch Manager
- Bank Auditor
```

The user's role, permission, tenant, region, or branch assignments are not stored in this entity.

Those concerns belong to the Authorization module, which may associate a single user with multiple roles and different authorization scopes.

Since the platform is invite-only, users will normally begin in:

```
INVITED
```

status and transition to:

```
REGISTERED
```

before reaching:

```
ACTIVE
```

after completing initial password creation and required MFA verification.

* * *

## 3\. Table Definition

| **Property Name** | **Datatype** | **Size** | **Primary Key** | **Auto Increment** | **Foreign Key** | **Unique** | **Nullable** | **Default Value** | **Description** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable internal identifier for the user |
| `email` | `NVARCHAR` | 320 | No | No | — | No | No | — | User's original/display email address |
| `normalized_email` | `NVARCHAR` | 320 | No | No | — | Yes | No | — | Canonical normalized email used for lookup and uniqueness |
| `first_name` | `NVARCHAR` | 100 | No | No | — | No | No | — | User's first name |
| contact\_version | INT | 4 bytes | No | No | — | No | No | 0 | Identity-owned managed-name/phone version; CHECK >= 0; increment atomically for actual changes, including case-only edits |
| `middle_name` | `NVARCHAR` | 100 | No | No | — | No | Yes | `NULL` | User's middle name, if available |
| `last_name` | `NVARCHAR` | 100 | No | No | — | No | No | — | User's last name |
| `country_code` | `VARCHAR` | 8 | No | No | — | No | Yes | `NULL` | Telephone country code such as `+91` |
| `mobile_number` | `VARCHAR` | 20 | No | No | — | No | Yes | `NULL` | User's mobile number |
| `status` | `VARCHAR` | 30 | No | No | — | No | No | `INVITED` | Current lifecycle/security status of the user |
| `email_verified_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when email ownership was verified |
| `activated_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when account activation was completed |
| `mfa_enabled` | `BIT` | 1 | No | No | — | No | No | `1` | Indicates whether MFA is enabled/required for the account |
| `last_login_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp of the latest successful login |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the user record was created |
| `created_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who created or invited this user; may be NULL for system/bootstrap creation |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of the latest update |
| `updated_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who last modified the record |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Used for optimistic concurrency control |

* * *

## 4\. Example Records

| user\_id | email | normalized\_email | first\_name | middle\_name | last\_name | country\_code | mobile\_number | status | email\_verified\_at | activated\_at | mfa\_enabled | last\_login\_at | created\_by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `9A20D997-6C0D-4B3E-91BC-30AB005F1001` | `admin@brownbox.com` | `admin@brownbox.com` | Hardik | NULL | Patel | `+91` | `9876543210` | `ACTIVE` | `2026-01-10 06:30:00.000` | `2026-01-10 06:35:00.000` | 1 | `2026-09-07 07:42:15.221` | NULL |
| `D401AE73-4178-4DBD-B28A-9BC075681002` | `saleshead@brownbox.com` | `saleshead@brownbox.com` | Rahul | NULL | Shah | `+91` | `9811111111` | `ACTIVE` | `2026-08-15 09:12:20.100` | `2026-08-15 09:16:42.300` | 1 | `2026-09-06 11:27:02.725` | `9A20D997-6C0D-4B3E-91BC-30AB005F1001` |
| `885AA786-B13A-4985-8FEB-B31D48C91003` | `hradmin@samplebank.com` | `hradmin@samplebank.com` | Priya | M. | Sharma | `+91` | `9822222222` | `INVITED` | NULL | NULL | 1 | NULL | `D401AE73-4178-4DBD-B28A-9BC075681002` |
| `28A07A71-0D55-41BA-A39A-F8190B221004` | `director@samplebank.com` | `director@samplebank.com` | Amit | NULL | Mehta | `+91` | `9833333333` | `LOCKED` | `2026-08-20 10:01:00.000` | `2026-08-20 10:05:25.000` | 1 | `2026-09-05 05:12:42.502` | `885AA786-B13A-4985-8FEB-B31D48C91003` |

* * *

## 5\. Recommended User Status Values

The initial recommended lifecycle values are:

```
INVITED
REGISTERED
ACTIVE
INACTIVE
LOCKED
SUSPENDED
DEACTIVATED
```

### `INVITED`

The user has been created and invited but has not completed activation.

Typical state:

```
Invitation sent
Password not yet created
MFA not yet verified
```

### `REGISTERED`

The user has been registered but has not completed MFA.

Typical state:

```
Invitation accepted
Password created
MFA not yet verified
```

### `ACTIVE`

The user has completed onboarding and is allowed to authenticate, subject to authorization.

### `INACTIVE`

The user exists but is temporarily inactive.

This may be used where access has been intentionally disabled without permanently deactivating the account.

### `LOCKED`

The account has been locked because of a security condition.

Examples:

```
Administrative/security hold (not temporary failed-password lockout)

Security policy violation

Suspicious activity
```

A temporary lock duration should be stored in the credential/security entity rather than directly in `users`.

### `SUSPENDED`

The user has been administratively suspended.

This is distinct from an automatic security lockout.

### `DEACTIVATED`

The user has been intentionally deactivated and should no longer have platform access.

The record should normally be retained for audit and historical references.

* * *

## 6\. Recommended Status Transition

A normal onboarding lifecycle is:

```
User Created
     ↓
INVITED
     ↓
Invitation Accepted
     ↓
Password Created
     ↓
REGISTERED
     ↓
MFA Verified
     ↓
ACTIVE
```

Other possible transitions:

```
ACTIVE
   ↓
LOCKED
   ↓
ACTIVE
```

or:

```
ACTIVE
   ↓
SUSPENDED
   ↓
ACTIVE
```

or:

```
ACTIVE
   ↓
DEACTIVATED
```

Status transitions should be performed through controlled application logic rather than arbitrary database updates.

* * *

## 7\. Important Constraints

### Unique normalized email

The following uniqueness constraint should exist:

```
UNIQUE (normalized_email)
```

This prevents multiple accounts being created for equivalent email addresses.

Example:

```
Hardik.Patel@BrownBox.com

hardik.patel@brownbox.com
```

should resolve to the same normalized identity if the platform's email-normalization policy treats them equivalently.

Do not rely only on case-sensitive comparison behavior of the database.

* * *

## 8\. Email Normalization

Application code should normalize the email before searching or creating users.

A typical baseline is:

```
Trim surrounding whitespace

Convert domain/case according to approved normalization policy

Store original value in email

Store canonical value in normalized_email
```

Example:

```
Input:
  Hardik.Patel@BrownBox.com

email:
  Hardik.Patel@BrownBox.com

normalized_email:
  hardik.patel@brownbox.com
```

Do not implement provider-specific transformations such as removing Gmail dots or `+` aliases unless there is an explicit business rule.

* * *

## 9\. Why Roles and Authorization Assignments Are Not Stored Here

Do not add fields such as:

```text
role_id
role
role_ids
permissions
permission_ids
tenant_role
authorization_scope
```

directly to `users`.

Authorization is modeled separately because a single user may have:

- Multiple roles

- Different roles for different tenants

- Tenant-specific authorization

- Region-specific authorization

- Branch-specific authorization

- Platform-wide authorization

- Custom roles created in the future

For example:

```
User U100

Role Assignment 1
-----------------
Role: BANK_BOARD_DIRECTOR
Tenant: BANK_A

Role Assignment 2
-----------------
Role: BANK_REGIONAL_MANAGER
Tenant: BANK_A
Region: WEST
```

Therefore, the relationship is not:

```
User
  ↓
Role
```

It is conceptually:

```
User
  ↓
Authorization Role Assignments
  ↓
Role
  ↓
Permissions
  ↓
Scope / Policy
```

The `users` entity owns the user's identity and lifecycle only.

The Authorization module owns:

- Roles

- Permissions

- Role-permission mappings

- User-role assignments

- Authorization scopes

- Assignable-role rules

- Effective authorization evaluation

* * *

## 10\. Why Password Is Not Stored Here

Do not add:

```
password
password_hash
password_salt
```

to this entity.

Authentication credentials belong in:

```
user_credentials
```

This keeps profile information separate from security-sensitive authentication information.

* * *

## 11\. Why Device Information Is Not Stored Here

Do not add fields such as:

```
device_type
browser
browser_version
os
os_version
ip_address
latitude
longitude
firebase_token
```

to `users`.

A user can use multiple devices.

The relationship is:

```
USER
  │
  ├── DEVICE 1
  ├── DEVICE 2
  └── DEVICE 3
```

Therefore device information belongs to:

```
user_devices
```

and push tokens belong to:

```
device_push_tokens
```

* * *

## 12\. Why Session Information Is Not Stored Here

Do not store:

```
access_token
refresh_token
session_id
current_device
logged_in
```

directly on the user.

A user can have several concurrent sessions.

Example:

```
User
 │
 ├── Windows / Edge
 │       └── Session A
 │
 ├── iPad / Safari
 │       └── Session B
 │
 └── Mobile / Chrome
         └── Session C
```

Sessions therefore belong to:

```
user_sessions
```

* * *

## 13\. Why `last_login_at` Is Still Stored Here

Although detailed login history will exist elsewhere, `last_login_at` is useful as a denormalized convenience field.

It supports quick use cases such as:

```
User administration screen

"Last logged in" display

Dormant-account reporting

Operational queries
```

Detailed historical information remains in:

```
login_attempts
```

and:

```
audit_events
```

* * *

## 14\. Audit Requirements

Changes to user records should produce audit events in Cosmos DB.

Examples:

```
USER_CREATED

USER_INVITED

USER_ACTIVATED

USER_UPDATED

USER_LOCKED

USER_UNLOCKED

USER_SUSPENDED

USER_REACTIVATED

USER_DEACTIVATED
```

The SQL table should contain current operational state.

The audit database should contain the historical sequence of actions.

Example:

```
SQL
users.status = ACTIVE
```

while audit may contain:

```
10:00 USER_CREATED
10:02 USER_INVITED
10:15 PASSWORD_CREATED
10:15 USER_REGISTERED
10:16 MFA_VERIFIED
10:16 USER_ACTIVATED
```

* * *

## 15\. Developer Guidelines

### 15.1 Never physically delete a user for normal business flows

Avoid:

```sql
DELETE FROM users
WHERE user_id = ...
```

Prefer lifecycle transitions such as:

```
DEACTIVATED
```

This preserves referential integrity and audit history.

* * *

### 15.2 Always use `user_id` internally

Do not use email as the primary identity key between entities.

Use:

```
user_id
```

because email may legitimately change.

* * *

### 15.3 Never expose sequential identifiers

The platform uses:

```
UNIQUEIDENTIFIER
```

rather than auto-incrementing user IDs.

Do not introduce:

```
1
2
3
4
```

as publicly exposed user identifiers.

* * *

### 15.4 Never store plaintext passwords

Passwords belong to `user_credentials` and must be stored only using an approved password hashing algorithm.

Never store:

```
password
encrypted_password
recoverable_password
```

* * *

### 15.5 Never store OTP in this table

OTP belongs to:

```
mfa_challenges
```

and should not be stored in plaintext.

* * *

### 15.6 Never store tokens in this table

Do not add:

```
access_token
refresh_token
reset_token
invitation_token
firebase_token
```

to `users`.

Each has a dedicated security lifecycle and entity.

* * *

### 15.7 Store timestamps in UTC

All database timestamps should use UTC.

Use:

```
SYSUTCDATETIME()
```

not server-local time.

Conversion to user timezone is a presentation concern.

* * *

### 15.8 Treat email and mobile number as sensitive data

These values should:

```
Not be written unnecessarily to logs

Not be included unnecessarily in telemetry

Not be placed in URLs

Not be exposed to unauthorized users
```

Mask them where appropriate.

Example:

```
h*****@samplebank.com
```

* * *

### 15.9 Do not trust frontend status changes

The frontend must not be allowed to arbitrarily submit:

```json
{
  "status": "ACTIVE"
}
```

and cause an unrestricted state change.

Status transitions must be validated server-side against the business/security workflow.

* * *

### 15.10 Do not use `mfa_enabled` as proof MFA succeeded

`mfa_enabled = 1` means:

```
MFA is required/enabled for this account.
```

It does not mean:

```
MFA was successfully completed for the current login.
```

Current-login MFA state belongs to the authentication challenge/session flow.

* * *

### 15.11 Use optimistic concurrency

`row_version` should be checked when updating administrative user data.

This prevents one administrator unknowingly overwriting another administrator's changes.

Conceptually:

```
Admin A reads version 5

Admin B reads version 5

Admin A updates
    → version becomes 6

Admin B attempts update using version 5
    → Conflict
```

Return an appropriate conflict response instead of silently overwriting.

* * *

### 15.12 `created_by` can be NULL only for system/bootstrap flows

Examples:

```
Pre-seeded initial Super Admin

System migration

Controlled bootstrap process
```

Normal invited users should have:

```
created_by = inviting user_id
```

* * *

### 15.13 Do not infer authorization from this table

The `users` table answers:

```
Who is this user?
What is the user's current account lifecycle state?
```

It does not answer:

```
What roles does this user have?
What permissions does this user have?
For which tenant, region, or branch do those permissions apply?
Can this user perform a particular operation?
```

All role assignments, permissions, scopes, and authorization-policy decisions must be resolved through the **Authorization module**.

Never introduce application logic such as:

```
if (user.role === 'SUPER_ADMIN') {
  // allow operation
}
```

based on fields in `users`.

Business APIs must use the centralized Authorization capability.

* * *

### 15.14 Do not infer tenant or authorization scope from this table

Never infer tenant membership or authorization scope from:

```
- Email domain
- User status
- User profile fields
- Naming conventions
- Created-by relationship
```

For example:

```
@samplebank.com
```

must not automatically imply:

```
Tenant = Sample Bank
```

Tenant association and authorization scope must be explicitly represented and validated through the appropriate Tenant Management and Authorization data.

A user may also have different authorization assignments across:

```
Tenant
Region
Branch
Platform
```

so `users` must remain independent of those scope relationships.

* * *

## 16\. Recommended Indexes

At minimum:

```
CREATE UNIQUE INDEX UX_users_normalized_email
ON users(normalized_email);
```

For administration/status queries:

```
CREATE INDEX IX_users_status
ON users(status);
```

For invitation/creator history where useful:

```
CREATE INDEX IX_users_created_by
ON users(created_by);
```

For dormant-user queries:

```
CREATE INDEX IX_users_last_login_at
ON users(last_login_at);
```

Index design should ultimately be validated against actual query patterns.

* * *

## 17\. Recommended Check Constraint

The database should prevent unknown user-status values.

Example:

```
CHECK (
  status IN (
    'INVITED',
    'REGISTERED',
    'ACTIVE',
    'INACTIVE',
    'LOCKED',
    'SUSPENDED',
    'DEACTIVATED'
  )
)
```

The same values should also be represented through strongly typed constants in application code.

* * *

## 18\. Security Classification

Suggested classification:

| **Property** | **Classification** |
| --- | --- |
| `user_id` | Internal |
| `email` | PII / Confidential |
| `normalized_email` | PII / Confidential |
| `first_name` | PII / Confidential |
| `middle_name` | PII / Confidential |
| `last_name` | PII / Confidential |
| `country_code` | PII |
| `mobile_number` | PII / Confidential |
| `status` | Internal |
| `email_verified_at` | Security / Internal |
| `activated_at` | Security / Internal |
| `mfa_enabled` | Security / Internal |
| `last_login_at` | Security / Confidential |
| `created_by` | Internal / Audit |
| `updated_by` | Internal / Audit |

Developers should handle these fields according to the platform's data-classification and privacy standards.

* * *

## 19\. Entity Relationships

Within the Identity module:

```
users
                           │
           ┌─────────────────┼───────────────────┐
           │               │                  │
           ▼               ▼                  ▼
  user_credentials   user_invitations   user_devices
           │                                  │
           ▼                                  ▼
 user_password_history                user_sessions
                                             │
                                             ▼
                                       refresh_tokens

                           │
                           ├────────→ mfa_challenges
                           │
                           ├────────→ login_attempts
                           │
                           └────────→ password_reset_requests
```

The `users` entity is also referenced by the Authorization module:

```
Identity Module                    Authorization Module

     users
       │
       │ user_id
       ▼
                               user_role_assignments
                                       │
                                       ▼
                                      roles
                                       │
                                       ▼
                                role_permissions
                                       │
                                       ▼
                                   permissions
```

The exact Authorization entity model is defined separately.

The important ownership boundary is:

```
users
    → Identity owns who the user is

Authorization
    → owns what the user is allowed to do
      and where that authorization applies
```

The `users` entity remains the root identity record while authentication, authorization, devices, sessions, tokens, and audit concerns maintain independent lifecycles.

* * *

## 20\. Entity Summary

```
Entity:
users

Purpose:
Maintain the authoritative platform user identity/profile record.

Primary Key:
user_id

Business Unique Key:
normalized_email

Default Initial Status:
INVITED

Stores Password:
No

Stores OTP:
No

Stores Access Token:
No

Stores Refresh Token:
No

Stores Device Information:
No

Stores Role:
No

Supports Multiple Roles:
Yes — through Authorization module

Stores Permissions:
No

Stores Tenant:
No

Stores Authorization Scope:
No

Authorization Owner:
Authorization module

Stores Current Profile:
Yes

Stores Lifecycle Status:
Yes

Stores Convenience Last Login:
Yes

Audit History:
Cosmos DB audit_events
```

The core design principle is:

> **Keep** `users` **focused on the user's identity and account lifecycle. Authentication secrets remain in dedicated Identity entities, while roles, permissions, assignments, and authorization scopes belong exclusively to the Authorization module.**

## Create-user field ownership amendment

Existing first\_name and last\_name stay required, middle\_name optional. Email/normalized\_email uniqueness unchanged. country\_code/mobile\_number remain nullable in SQL for existing/bootstrap identities; new Send User Invitation validates both required at the boundary. Phone is not a unique identifier, credential, MFA destination or verified-phone assertion. Do not add Department fields to Identity users.

## Canonical account state and directory labels

Identity owns the persisted status and lifecycle; User Management exposes a derived directoryStatus. Do not create another user-status table, add PENDING to Identity's SQL CHECK, or persist a competing profile status.

| Canonical Identity status | directoryStatus / UI | Meaning |
| --- | --- | --- |
| INVITED | PENDING | Invitation-stage account; its invitation may separately be PENDING, EXPIRED, REVOKED or SUPERSEDED. |
| REGISTERED | PENDING | Password established; activation MFA incomplete. |
| ACTIVE | ACTIVE | Account activated; permissions and session validation still apply. |
| INACTIVE / LOCKED / SUSPENDED / DEACTIVATED | INACTIVE | Disabled or administratively held account; preserve the exact status for permitted UI explanation. |

- Use USER\_DIRECTORY\_STATUS={PENDING,ACTIVE,INACTIVE} as a code constant only. The existing status query continues to accept one canonical Identity status. Add directoryStatus=PENDING|ACTIVE|INACTIVE for the three UI filter options; supplying both filters returns400/0001. Omitted means all authorized lifecycle states, not all platform users.

- Send creates INVITED, Accept moves to REGISTERED, Verify Activation MFA moves to ACTIVE, atomically with each owning workflow. Resend/revoke/expiry do not fabricate a new account status. Revoking an invitation leaves the reusable identity INVITED under the existing contract.

- Temporary failed-password lockout is credential.lockedUntil and does not set users.status=LOCKED or directoryStatus=INACTIVE. LOCKED is an administrative/security hold. No arbitrary client status field is accepted by Invite/Accept.

- Return status and directoryStatus together. UI Pending means onboarding incomplete, not necessarily a currently usable invitation. Use invitationStatus and expiresAt from the invitation APIs for resend/revoke controls.

- Existing USER.READ/resource visibility, no-store, top-level pagination meta and dependency errors remain. The subsequent directory/team amendment approves Head peer-directory reads, self-inclusive My Team and separate KPIs. Joining date derives from first activation. Profile photo upload remains a separate future workflow.

## First platform activation as joining source

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

activated\_at is write-once at first successful activation; reactivation never clears or replaces it. Identity migrations and owning lifecycle tests enforce this service invariant. No independent User Management joining-date write, status table, photo-storage column or upload endpoint is introduced here.

## Repository guard for first activation

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

## Administrative contact update and deactivation

Contact writes occur only through the owning Identity transaction port. Email/normalized\_email,employeeCode,activated\_at,password and status are not generic profile PATCH fields. Deactivation sets canonical DEACTIVATED without deleting account/history,invalidates all current access/recovery contexts with owning semantics and preserves first activation. Protected-target caller provenance and survivor protocol apply. The status writer joins the complete User Management/CRM UOW; no partial account shutdown followed by best-effort transfers.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

The quoted strong um1. validator uses deterministic canonical JSON, SHA-256 and canonical base64url. Inputs include contact\_version, current status, activatedAt, email, profile and Department versions, primary-role display/version where rendered, primary assignment ID/version or explicit NONE/AMBIGUOUS/NOT\_APPLICABLE marker, current PENDING/ACTIVE reporting-line ID/version and manager ID or absent marker, and the manager contact/profile versions needed by the representation. Include all remaining source values/versions that affect the core representation. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.

## Contact-version SQL definition

Fresh open baseline: contact\_version INT NOT NULL CONSTRAINT DF\_users\_contact\_version DEFAULT (0), CONSTRAINT CK\_users\_contact\_version CHECK (contact\_version >= 0). Retained databases use a reviewed forward migration; no unauthorized reset. Test all owning contact writers, case-only changes, no-op, login stability and concurrent compare/write.
