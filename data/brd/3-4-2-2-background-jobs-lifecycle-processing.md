---
pageId: "73170945"
title: "3.4.2.2. Background Jobs & Lifecycle Processing"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-10T10:17:09.114Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/73170945/3.4.2.2.+Background+Jobs+Lifecycle+Processing"
parentId: "6389761"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.2.2. Background Jobs & Lifecycle Processing

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved lifecycle and dispatch coordination

Conditional expiry jobs cannot overwrite a renewed invitation expiry or a terminal challenge/session state. Request-time checks remain authoritative. Activation resend carries group budgets and cannot extend its root window.

Invitation dispatch skips stale send generations or revoked/consumed contexts. Protected OTP/invitation payloads have strict retention/access; provider retries retain one stable idempotency key. Persist permanent/template/catalogue failures with actionable retry/dead-letter metrics. Operational reporting cannot depend solely on the failed notification path.

Audit events use the registered Identity/Authorization catalogues and durable publication idempotency. Failed OTP accounting commits despite error HTTP results; provider failure after commit never undoes a successful security transition.

* * *

|  |
| --- |

# 1\. Purpose

This document defines the background jobs required by the Identity module to manage time-based state transitions, lifecycle normalization, cleanup, retention, and security-related maintenance.

The Identity module contains several entities with time-based or terminal lifecycle states such as:

- OTP expiry

- Invitation expiry

- Session expiry

- Refresh-token expiry

- Password-reset expiry

- Login-attempt retention

- Device/token cleanup

Background jobs help keep persisted state accurate and prevent stale operational data from accumulating.

However, background jobs must **not** be the primary mechanism used to enforce security.

* * *

# 2\. Core Principle

The platform must always distinguish between:

```text
Runtime Security Enforcement
        vs
Background State Maintenance
```

## Runtime Security Enforcement

Security-sensitive operations must validate the current state synchronously.

Examples:

```
MFA verification
    → check expires_at before accepting OTP

Invitation activation
    → check expires_at before accepting invitation

Password reset
    → check expires_at before accepting reset token

Session validation
    → check idle_expires_at and absolute_expires_at

Refresh token usage
    → check token expires_at and status
```

## Background State Maintenance

Background jobs update stale persisted state after the fact.

Example:

```
MFA row:

status = PENDING
expires_at = 10:10

Current time = 10:30

Runtime behavior:
OTP is already invalid.

Background job:
PENDING → EXPIRED
```

Therefore:

> A delayed or failed background job must never allow an expired credential, challenge, token, invitation, or session to remain usable.

* * *

# 3\. Why Background Jobs Are Still Needed

Even when security is enforced inline, jobs are useful for:

- Updating stale statuses

- Making reporting accurate

- Simplifying operational queries

- Cleaning expired records

- Enforcing retention policies

- Archiving high-volume data

- Retrying asynchronous operations

- Revoking dependent security state

- Sending delayed notifications

- Detecting stale/incomplete workflows

* * *

# 4\. Recommended Job Infrastructure

As per our current platform architecture, background processing can use:

```
Azure Service Bus
+
BullMQ / Worker Infrastructure
```

The exact implementation may evolve, but jobs should follow these principles:

```
Idempotent

Retryable

Observable

Batch-oriented where appropriate

Safe under concurrent execution

Tenant-aware where required

Audited for security-sensitive actions
```

* * *

# 5\. Identity Background Job Catalogue

Recommended jobs:

| Job Name | Purpose | Recommended Frequency |
| --- | --- | --- |
| `IDENTITY_EXPIRE_INVITATIONS_JOB` | Marks expired pending invitations as `EXPIRED` | Every 5–15 minutes |
| `IDENTITY_EXPIRE_MFA_CHALLENGES_JOB` | Marks expired MFA challenges as `EXPIRED` | Every 1–5 minutes |
| `IDENTITY_EXPIRE_SESSIONS_JOB` | Marks idle/absolute-expired sessions as `EXPIRED` | Every 5 minutes |
| `IDENTITY_EXPIRE_REFRESH_TOKENS_JOB` | Marks expired active refresh tokens as `EXPIRED` | Every 15–60 minutes |
| `IDENTITY_EXPIRE_PASSWORD_RESET_REQUESTS_JOB` | Marks stale reset requests as `EXPIRED` | Every 5–15 minutes |
| `IDENTITY_LOGIN_ATTEMPT_RETENTION_JOB` | Deletes/archives login attempts outside retention | Daily |
| `IDENTITY_STALE_ACTIVATION_REVIEW_JOB` | Finds users stuck in `INVITED` / `REGISTERED` states for policy handling | Daily |
| `IDENTITY_DEVICE_MAINTENANCE_JOB` | Performs stale-device maintenance where policy requires | Daily / Weekly |
| `IDENTITY_PUSH_TOKEN_MAINTENANCE_JOB` | Cleans or invalidates stale push registrations | Daily |
| `IDENTITY_SESSION_DEPENDENCY_CLEANUP_JOB` | Ensures revoked/expired sessions have no active refresh tokens | Every 5–15 minutes |
| `IDENTITY_SECURITY_STATE_RECONCILIATION_JOB` | Detects inconsistent Identity security states | Hourly / Daily |

Not every job is mandatory for the first release.

The most important initial jobs are:

```
Invitation Expiry
MFA Expiry
Session Expiry
Refresh Token Expiry
Password Reset Expiry
Login Attempt Retention
```

* * *

# 6\. Entity-by-Entity Background Processing

The following sections cover all 11 Identity SQL entities.

* * *

# 7\. `users`

**Background Processing Requirement**

No direct generic expiry job is required for normal active users.

However, background processing may be useful for incomplete onboarding.

Relevant statuses:

```
INVITED
REGISTERED
ACTIVE
INACTIVE
LOCKED
SUSPENDED
DEACTIVATED
```

**Potential Job**

```
IDENTITY_STALE_ACTIVATION_REVIEW_JOB
```

Purpose:

```
Find users remaining in:
INVITED
REGISTERED

for longer than the configured onboarding policy.
```

Possible actions:

```
Send reminder
Expire related invitation
Invalidate stale activation workflow
Flag for administrative review
```

We should not automatically delete users merely because activation was not completed.

* * *

# 8\. `user_invitations`

Relevant fields:

```
status
expires_at
accepted_at
revoked_at
last_sent_at
```

**Background Job**

```
IDENTITY_EXPIRE_INVITATIONS_JOB
```

Query concept:

```
WHERE status = PENDING
AND expires_at <= current UTC
```

Action:

```
status = EXPIRED
```

Optional:

```
Create audit event:
IDENTITY.INVITATION_EXPIRED
```

**Important**

Even before the job runs:

```
current time >= expires_at
```

must cause invitation validation to fail.

* * *

# 9\. `user_credentials`

Relevant fields:

```
failed_login_count
last_failed_login_at
locked_until
must_change_password
credential_version
```

**Account Lock Expiry**

We do **not necessarily need a job** to unlock accounts.

Preferred runtime behavior:

```
if locked_until != NULL
and current time >= locked_until
    → account is no longer considered temporarily locked
```

The next successful/eligible authentication flow may reset:

```
failed_login_count
locked_until
```

**Optional Job**

```
IDENTITY_CLEAR_EXPIRED_LOCKS_JOB
```

This can normalize records such as:

```
locked_until < now
```

but it is not required for security.

Recommendation:

```
Do not create this job initially.
Handle lock expiry lazily at authentication time.
```

* * *

# 10\. `user_password_history`

No time-based operational job is required.

Password history should remain available according to our configured credential-retention policy.

Potential future job:

```
IDENTITY_PASSWORD_HISTORY_RETENTION_JOB
```

only if security/privacy policy later defines a maximum retention period.

For our current design:

```
No recurring job required.
```

* * *

# 11\. `mfa_challenges`

Relevant fields:

```
status
expires_at
attempt_count
max_attempts
resend_count
max_resends
verified_at
invalidated_at
```

**Background Job**

```
IDENTITY_EXPIRE_MFA_CHALLENGES_JOB
```

Query:

```
WHERE status = PENDING
AND expires_at <= current UTC
```

Action:

```
status = EXPIRED
```

Possible audit:

```
IDENTITY.MFA_CHALLENGE_EXPIRED
```

**Frequency**

Recommended:

```
Every 1–5 minutes
```

**Important**

OTP verification must always perform:

```
current time < expires_at
```

synchronously.

The job is not the security control.

* * *

# 12\. `user_devices`

Relevant fields:

```
status
last_seen_at
revoked_at
```

There is no default device expiry in our current requirements.

A known device may remain:

```
ACTIVE
```

even if it has no active session.

Therefore:

```
Do not automatically revoke devices simply because
they have not been used recently.
```

**Optional Maintenance Job**

```
IDENTITY_DEVICE_MAINTENANCE_JOB
```

Potential future responsibilities:

```
Identify long-unused devices
Notify user
Flag stale devices
Apply future retention policy
```

Recommendation:

```
Optional / future.
```

* * *

# 13\. `device_push_tokens`

Relevant fields:

```
status
last_refreshed_at
last_used_at
failure_count
last_failure_at
invalidated_at
revoked_at
```

**Background Job**

```
IDENTITY_PUSH_TOKEN_MAINTENANCE_JOB
```

Possible responsibilities:

```
Find tokens repeatedly failing delivery

Mark permanently invalid tokens as INVALID

Clean old SUPERSEDED / INVALID / REVOKED records
according to retention policy

Identify ACTIVE tokens not refreshed for an
extended policy-defined period
```

Provider responses should still invalidate tokens immediately when possible.

The job is primarily reconciliation and cleanup.

* * *

# 14\. `user_sessions`

Relevant fields:

```
status
last_activity_at
idle_expires_at
absolute_expires_at
logged_out_at
revoked_at
```

**Background Job**

```
IDENTITY_EXPIRE_SESSIONS_JOB
```

Query:

```
WHERE status = ACTIVE
AND (
    absolute_expires_at <= current UTC
    OR
    idle_expires_at <= current UTC
)
```

Action:

```
status = EXPIRED
```

Set appropriate:

```
IDENTITY_SESSION_EXPIRY_REASON
```

Example:

```
IDLE_TIMEOUT

ABSOLUTE_TIMEOUT
```

**Dependency Processing**

When a session expires:

```
Session → EXPIRED
        ↓
Active refresh-token family → revoke / invalidate
```

depending on our token/session policy.

**Frequency**

Recommended:

```
Every 5 minutes
```

**Important**

Every refresh/security-sensitive session validation must independently check expiry timestamps.

* * *

# 15\. `refresh_tokens`

Relevant fields:

```
status
issued_at
expires_at
used_at
revoked_at
reuse_detected_at
```

**Background Job**

```
IDENTITY_EXPIRE_REFRESH_TOKENS_JOB
```

Query:

```
WHERE status = ACTIVE
AND expires_at <= current UTC
```

Action:

```
status = EXPIRED
```

**Frequency**

Recommended:

```
Every 15–60 minutes
```

A token does not need to be marked `EXPIRED` immediately for security because refresh processing always checks:

```
expires_at
```

**Important**

A refresh token that is expired must never be accepted merely because its row still says:

```
ACTIVE
```

* * *

# 16\. Refresh Token Rotation Does Not Need a Background Job

These transitions happen synchronously:

```
ACTIVE → USED
```

when a token is rotated.

Likewise:

```
USED → REUSED
```

when token replay is detected.

These are request-driven security operations and must not be delegated to background jobs.

* * *

# 17\. `login_attempts`

This is expected to be one of the highest-volume Identity tables.

Relevant fields:

```
attempted_at
completed_at
result
```

**Background Job**

```
IDENTITY_LOGIN_ATTEMPT_RETENTION_JOB
```

Purpose:

```
Archive or purge records older than the configured
operational retention period.
```

Configuration:

```
IDENTITY_LOGIN_ATTEMPT_RETENTION_DAYS
```

Example:

```
Local = 30
DEV = 30
QA = 90
UAT = 90
PROD = security/compliance-approved value
```

**Frequency**

Recommended:

```
Daily
```

**Processing**

Use batches:

```
IDENTITY_LOGIN_ATTEMPT_CLEANUP_BATCH_SIZE
```

to avoid large SQL transactions.

* * *

# 18\. `password_reset_requests`

Relevant fields:

```
status
requested_at
expires_at
verified_at
completed_at
invalidated_at
superseded_at
attempt_count
```

**Background Job**

```
IDENTITY_EXPIRE_PASSWORD_RESET_REQUESTS_JOB
```

Query:

```
WHERE status IN (PENDING, VERIFIED)
AND expires_at <= current UTC
```

Action:

```
status = EXPIRED
```

**Frequency**

Recommended:

```
Every 5–15 minutes
```

**Important**

Password-reset validation must always check:

```
current time < expires_at
```

before allowing the operation.

* * *

# 19\. `user_invitations` + `users` Coordination

One area requiring careful policy is:

```
Invitation expired
while user is still INVITED
```

Possible processing:

```
Invitation → EXPIRED
User remains INVITED
```

This is usually preferable to automatically changing the user status.

A new invitation may then be issued.

For:

```
User = REGISTERED
```

we should not expire the user's credential merely because the original invitation expired, because the invitation was already consumed when the password was created.

* * *

# 20\. Session Dependency Cleanup

We should consider a reconciliation job:

```
IDENTITY_SESSION_DEPENDENCY_CLEANUP_JOB
```

Purpose:

Find inconsistent states such as:

```
Session = REVOKED
but
Refresh Token = ACTIVE
```

or:

```
Session = EXPIRED
but
Refresh Token = ACTIVE
```

Action:

```
Revoke active refresh tokens belonging to terminal sessions
```

This should normally already happen transactionally during the security operation.

The job serves as a safety net.

* * *

# 21\. Security State Reconciliation Job

A broader reconciliation job can periodically identify impossible or inconsistent states.

Recommended name:

```
IDENTITY_SECURITY_STATE_RECONCILIATION_JOB
```

Examples:

```
ACTIVE refresh token
+
REVOKED session

ACTIVE session
+
REVOKED device

ACTIVE session
+
DEACTIVATED user

VERIFIED MFA challenge
+
login attempt still IN_PROGRESS for excessive time

REGISTERED user
+
no credentials

ACTIVE user
+
no credentials
```

The job should primarily:

```
Detect
Alert
Audit
Repair only when the repair rule is unambiguous
```

It should not silently make risky security decisions.

* * *

# 22\. Login Attempts Stuck in `IN_PROGRESS`

A login attempt may remain:

```
IN_PROGRESS
```

if the user closes the browser before completing MFA.

We should define an authentication-flow timeout.

Example:

```
Authentication attempt started:
10:00

MFA never completed
```

After the configured authentication timeout, the attempt can logically become:

```
FAILED
failure_reason = AUTHENTICATION_TIMEOUT
```

**Potential Job**

```
IDENTITY_EXPIRE_LOGIN_ATTEMPTS_JOB
```

Query:

```
WHERE result = IN_PROGRESS
AND attempted_at < current UTC - authentication_timeout
```

Action:

```
result = FAILED
failure_reason = AUTHENTICATION_TIMEOUT
completed_at = current UTC
```

This is useful operationally.

Recommended frequency:

```
Every 5–15 minutes
```

* * *

# 23\. Entity Summary Matrix

| Entity | Needs Background Job? | Job / Handling |
| --- | --- | --- |
| `users` | Optional | Stale onboarding review |
| `user_invitations` | Yes | Expire stale `PENDING` invitations |
| `user_credentials` | Usually No | Lockout expiry handled lazily; optional normalization |
| `user_password_history` | No | Retention only if future policy requires |
| `mfa_challenges` | Yes | Expire stale `PENDING` challenges |
| `user_devices` | Optional | Stale-device maintenance only |
| `device_push_tokens` | Recommended | Invalid/stale token reconciliation and cleanup |
| `user_sessions` | Yes | Expire idle/absolute-expired sessions |
| `refresh_tokens` | Yes | Mark stale active tokens `EXPIRED` |
| `login_attempts` | Yes | Retention cleanup + optional stale `IN_PROGRESS` expiry |
| `password_reset_requests` | Yes | Expire stale `PENDING` / `VERIFIED` requests |

* * *

# 24\. Recommended Initial Jobs

For the first implementation, I recommend the following mandatory set:

```
1. IDENTITY_EXPIRE_INVITATIONS_JOB

2. IDENTITY_EXPIRE_MFA_CHALLENGES_JOB

3. IDENTITY_EXPIRE_SESSIONS_JOB

4. IDENTITY_EXPIRE_REFRESH_TOKENS_JOB

5. IDENTITY_EXPIRE_PASSWORD_RESET_REQUESTS_JOB

6. IDENTITY_EXPIRE_LOGIN_ATTEMPTS_JOB

7. IDENTITY_LOGIN_ATTEMPT_RETENTION_JOB
```

Recommended safety-net jobs:

```
8. IDENTITY_SESSION_DEPENDENCY_CLEANUP_JOB

9. IDENTITY_SECURITY_STATE_RECONCILIATION_JOB
```

Optional/future:

```
10. IDENTITY_DEVICE_MAINTENANCE_JOB

11. IDENTITY_PUSH_TOKEN_MAINTENANCE_JOB

12. IDENTITY_STALE_ACTIVATION_REVIEW_JOB
```

* * *

# 25\. Suggested Scheduling

| Job | Suggested Schedule |
| --- | --- |
| Invitation expiry | Every 10 minutes |
| MFA expiry | Every 2 minutes |
| Session expiry | Every 5 minutes |
| Refresh-token expiry | Every 30 minutes |
| Password-reset expiry | Every 10 minutes |
| Login attempt timeout | Every 10 minutes |
| Session dependency reconciliation | Every 10 minutes |
| Security-state reconciliation | Hourly |
| Login-attempt retention | Daily |
| Device maintenance | Daily / Weekly |
| Push-token maintenance | Daily |
| Stale activation review | Daily |

The exact frequency should be runtime configuration rather than hard-coded where operational tuning may be required.

* * *

# 26\. Job Idempotency

Every background job must be idempotent.

Example:

```
MFA Challenge already EXPIRED
        ↓
Job runs again
        ↓
No harmful change
```

Jobs should update only eligible records.

Example:

```sql
UPDATE mfa_challenges
SET status = 'EXPIRED'
WHERE status = 'PENDING'
  AND expires_at <= SYSUTCDATETIME();
```

Equivalent transactional/ORM logic may be used.

* * *

# 27\. Batch Processing

Large jobs must operate in batches.

Examples:

```
Login-attempt cleanup
Expired session processing
Refresh-token cleanup
```

Avoid:

```
UPDATE / DELETE millions of rows in one transaction
```

Use configurable batch size and repeat until the eligible batch is exhausted.

* * *

# 28\. Concurrency

Jobs may run while application requests are modifying the same records.

Example:

```
MFA job reads PENDING challenge
         │
         │ same time
         ▼
User submits correct OTP
```

The update must be conditional.

Conceptually:

```
UPDATE
WHERE status = PENDING
AND expires_at <= now
```

If the verification request has already changed:

```
status = VERIFIED
```

the job must not overwrite it.

* * *

# 29\. Auditing Background Jobs

Not every individual housekeeping update needs a high-volume compliance audit event.

For security-relevant state transitions, audit should be considered.

Examples:

```
SESSION_EXPIRED
SESSION_REVOKED
PASSWORD_RESET_EXPIRED
INVITATION_EXPIRED
```

Operational job execution itself should also be observable through:

```
Logs
Metrics
Tracing
Alerts
```

Example metrics:

```
records_scanned
records_updated
records_failed
duration
retry_count
last_success_time
```

* * *

# 30\. Job Failure Handling

A job failure must not weaken authentication security.

Example:

```
MFA expiry job fails for 30 minutes
```

Still:

```
expired OTP cannot be used
```

because runtime validation checks `expires_at`.

This principle must hold for:

```
Invitations
MFA
Sessions
Refresh Tokens
Password Reset Requests
```

* * *

# 31\. Distributed Execution

If multiple application instances or workers are running, we must prevent harmful duplicate execution.

Possible strategies include:

```
BullMQ job locking

Distributed lock

Single scheduled producer + multiple workers

Database conditional updates

Idempotent job design
```

Idempotency remains mandatory even when locking exists.

* * *

# 32\. Background Job Configuration

We should eventually define runtime variables such as:

```
IDENTITY_JOBS_ENABLED

IDENTITY_INVITATION_EXPIRY_JOB_ENABLED
IDENTITY_MFA_EXPIRY_JOB_ENABLED
IDENTITY_SESSION_EXPIRY_JOB_ENABLED
IDENTITY_REFRESH_TOKEN_EXPIRY_JOB_ENABLED
IDENTITY_PASSWORD_RESET_EXPIRY_JOB_ENABLED
IDENTITY_LOGIN_ATTEMPT_EXPIRY_JOB_ENABLED
IDENTITY_LOGIN_ATTEMPT_RETENTION_JOB_ENABLED

IDENTITY_JOB_BATCH_SIZE

IDENTITY_SECURITY_RECONCILIATION_JOB_ENABLED
```

Scheduling values can also be configurable where required.

Example:

```
IDENTITY_MFA_EXPIRY_JOB_INTERVAL_SECONDS
IDENTITY_SESSION_EXPIRY_JOB_INTERVAL_SECONDS
```

We should avoid making every schedule configurable unless operational tuning is genuinely expected.

* * *

# 33\. Future Modules

The same pattern will apply outside Identity.

Examples:

```
Invitation expiry
Approval expiry
Temporary access expiry
Notification retries
Data-retention cleanup
File-processing retries
Upload expiration
Report generation
Tenant provisioning
Scheduled aggregation
Audit archival
```

Therefore the background-job infrastructure should be shared platform infrastructure, while individual modules own:

```
Their jobs
Their schedules/policies
Their data transitions
Their failure handling
```

* * *

# 34\. Shared vs Identity Ownership

Shared platform owns:

```
Job infrastructure
Worker execution
Retries
Dead-letter handling
Scheduling
Distributed locking
Observability
Metrics
```

Identity owns:

```
Which Identity records expire
How Identity states transition
Identity batch queries
Identity security reconciliation
Identity job-specific audit events
```

This follows the same modular-monolith boundary as the rest of our design.

* * *

# 35\. Final Principle

The architecture should follow:

```
Request-Time Validation
        ↓
Always authoritative for security

Background Jobs
        ↓
State normalization
Cleanup
Retention
Reconciliation
Operational maintenance
```

The most important rule is:

> Background jobs may make Identity data cleaner and more accurate, but no authentication decision should become insecure merely because a scheduled job has not run yet.
