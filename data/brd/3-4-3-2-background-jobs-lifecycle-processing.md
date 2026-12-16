---
pageId: "80838657"
title: "3.4.3.2. Background Jobs & Lifecycle Processing"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-09-24T12:46:06.874Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/80838657/3.4.3.2.+Background+Jobs+Lifecycle+Processing"
parentId: "5668899"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.3. RBAC & Authorization Service"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.3.2. Background Jobs & Lifecycle Processing

|  |
| --- |

# 1\. Purpose

This document defines the background jobs required by the Authorization module to manage:

```text
Time-bound role assignments

Scheduled role assignments

Persisted status normalization

Authorization-state reconciliation

Operational consistency

Stale pending assignments

Cache/state maintenance where required
```

The Authorization module contains fewer naturally expiring security artifacts than Identity.

Most Authorization entities represent relatively stable policy or configuration:

```
roles

permissions

role_permissions

user_role_assignment_scopes

role_assignment_rules
```

The primary time-based Authorization entity is:

```
user_role_assignments
```

through:

```
valid_from
valid_until
status
```

Examples include:

```
Temporary Bank Branch Manager

Temporary Bank Auditor

Temporary Regional Manager

Acting manager during employee leave

Future-dated role assignment
```

Background jobs help ensure that persisted Authorization state accurately reflects these lifecycle transitions.

However, background jobs must **not** be the primary mechanism used to enforce Authorization security.

* * *

# 2\. Core Principle

Authorization must distinguish between:

```
Runtime Authorization Enforcement
        vs
Background State Maintenance
```

## Runtime Authorization Enforcement

Protected operations must synchronously validate current Authorization state.

Examples:

```
Role assignment
    → check status

Temporary role
    → check valid_from
    → check valid_until

Role
    → check role.status

Role permission
    → check mapping.status

Permission
    → check permission.status

Assignment scope
    → check scope.status

Role assignment rule
    → check rule.status
```

For example:

```
Role Assignment:

status = ACTIVE
valid_until = 2026-10-31 23:59 UTC

Current time = 2026-11-01 00:05 UTC
```

Even if the database row still says:

```
status = ACTIVE
```

Authorization must treat the assignment as:

```
EXPIRED / ineffective
```

because:

```
current UTC >= valid_until
```

The protected operation must therefore be denied immediately.

## Background State Maintenance

A background job later normalizes:

```
ACTIVE
    ↓
EXPIRED
```

so persisted state matches runtime reality.

Therefore:

> A delayed or failed Authorization background job must never allow an expired, revoked, inactive, or out-of-scope authorization grant to remain effective.

* * *

# 3\. Why Authorization Background Jobs Are Still Needed

Even though Authorization is enforced synchronously, jobs remain useful for:

```
Updating stale persisted statuses

Expiring temporary role assignments

Activating scheduled assignments where policy uses PENDING

Detecting inconsistent Authorization state

Simplifying administrative queries

Improving reporting accuracy

Reconciling dependent Authorization records

Detecting stale/incomplete workflows

Supporting operational monitoring
```

Jobs are primarily:

```
State normalization
+
Reconciliation
+
Operational maintenance
```

not request-time access control.

* * *

# 4\. Recommended Job Infrastructure

Authorization should use the same shared background-processing infrastructure as other platform modules:

```
Azure Service Bus
+
BullMQ / Worker Infrastructure
```

Background jobs should be:

```
Idempotent

Retryable

Observable

Batch-oriented where appropriate

Safe under concurrent execution

Tenant-aware where applicable

Audited where security-sensitive
```

The shared platform owns:

```
Scheduling

Worker execution

Retries

Dead-letter handling

Distributed locking

Metrics

Tracing

Operational alerts
```

Authorization owns:

```
Which Authorization records transition

Eligibility queries

Authorization-specific repair logic

Authorization-specific audit events
```

* * *

# 5\. Authorization Background Job Catalogue

Recommended Authorization jobs:

| Job Name | Purpose | Recommended Frequency |
| --- | --- | --- |
| `AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB` | Marks elapsed time-bound role assignments as `EXPIRED` | Every 5 minutes |
| `AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB` | Activates eligible `PENDING` assignments whose prerequisites are satisfied and `valid_from` has been reached | Every 5 minutes / Optional |
| `AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB` | Detects assignments remaining `PENDING` beyond expected workflow duration | Daily / Optional |
| `AUTHORIZATION_STATE_RECONCILIATION_JOB` | Detects impossible or inconsistent Authorization states | Hourly / Daily |

For the first release, I recommend:

```
Mandatory:

1. AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB

Recommended Safety Net:

2. AUTHORIZATION_STATE_RECONCILIATION_JOB

Optional / Workflow Dependent:

3. AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB

4. AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB
```

* * *

# 6\. Entity-by-Entity Background Processing

The following sections cover all six Authorization SQL entities:

```
roles

permissions

role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules
```

* * *

# 7\. `roles`

Relevant fields:

```
status
permission_version
updated_at
```

Possible statuses:

```
ACTIVE
INACTIVE
```

## Background Processing Requirement

No normal recurring lifecycle job is required.

Role activation and deactivation are administrative/security operations and should occur synchronously.

For example:

```
ACTIVE → INACTIVE
```

must happen through an authorized administrative workflow.

Do not create a job that automatically deactivates roles merely because they have not been used recently.

## Recommendation

```
No recurring role lifecycle job required.
```

Role consistency may still be inspected by:

```
AUTHORIZATION_STATE_RECONCILIATION_JOB
```

* * *

# 8\. `permissions`

Relevant fields:

```
status
is_sensitive
requires_step_up_mfa
updated_at
```

Possible statuses:

```
ACTIVE
INACTIVE
```

## Background Processing Requirement

No recurring expiry job is required.

Permission definitions are system-controlled capabilities and do not currently contain:

```
expires_at
valid_from
valid_until
```

Activation/deactivation should occur through controlled administrative/release workflows.

## Recommendation

```
No recurring job required.
```

* * *

# 9\. `role_permissions`

Relevant fields:

```
status
granted_at
revoked_at
```

Possible statuses:

```
ACTIVE
REVOKED
```

## Background Processing Requirement

No time-based recurring job is required.

Transitions happen synchronously:

```
ACTIVE → REVOKED
```

or:

```
REVOKED → ACTIVE
```

when an authorized administrator grants, revokes, or re-grants a permission.

Every effective mapping change must synchronously:

```
Update role_permissions

Increment roles.permission_version

Invalidate affected Authorization cache

Write audit event
```

## Important

Do not delegate permission revocation to a background job.

Permission changes are security-sensitive administrative actions.

## Recommendation

```
No recurring lifecycle job required.
```

Consistency may be checked by:

```
AUTHORIZATION_STATE_RECONCILIATION_JOB
```

* * *

# 10\. `user_role_assignments`

This is the primary Authorization entity requiring lifecycle background processing.

Relevant fields:

```
status
valid_from
valid_until
assigned_at
activated_at
revoked_at
source_type
updated_at
```

Statuses:

```
PENDING
ACTIVE
REVOKED
EXPIRED
```

* * *

# 11\. Role Assignment Expiry

## Background Job

```
AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
```

Purpose:

```
Normalize elapsed temporary role assignments
from ACTIVE to EXPIRED.
```

Query concept:

```
WHERE status = 'ACTIVE'
AND valid_until IS NOT NULL
AND valid_until <= SYSUTCDATETIME()
```

Action:

```
status = EXPIRED
updated_at = current UTC
```

Potential audit event:

```
AUTHORIZATION.ROLE_ASSIGNMENT_EXPIRED
```

Then:

```
Invalidate affected user's Authorization cache
```

## Frequency

Recommended:

```
Every 5 minutes
```

* * *

# 12\. Runtime Expiry Is Still Authoritative

Even before the expiry job runs:

```
current UTC >= valid_until
```

must cause the assignment to contribute:

```
NO EFFECTIVE AUTHORIZATION
```

Example:

```
Temporary Branch Manager

valid_until = 10:00

Current time = 10:03

Database:
status = ACTIVE
```

Runtime result:

```
Assignment ineffective
    ↓
DENY if no other applicable assignment exists
```

Later:

```
AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
```

updates:

```
ACTIVE → EXPIRED
```

The job is state normalization only.

* * *

# 13\. Future-Dated Role Assignments

A role assignment may have:

```
valid_from > current UTC
```

Example:

```
Temporary Branch Manager created:
20 September

valid_from:
1 October
```

Runtime Authorization must enforce:

```
current UTC >= valid_from
```

before using the assignment.

If not:

```
ASSIGNMENT_NOT_YET_EFFECTIVE
```

* * *

# 14\. Scheduled Assignment Activation

Depending on our implementation policy, future assignments may remain:

```
PENDING
```

until:

```
valid_from
```

is reached.

If we choose this model, use:

```
AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB
```

Query concept:

```
WHERE status = 'PENDING'
AND valid_from IS NOT NULL
AND valid_from <= SYSUTCDATETIME()
```

However, the job must **not** activate assignments that still require another prerequisite.

Examples:

```
User activation incomplete

Approval pending

Required scope missing

Target role inactive

Security policy blocked
```

Therefore activation logic must evaluate:

```
All activation prerequisites satisfied?
```

before:

```
PENDING → ACTIVE
```

## Recommendation

This job is:

```
Optional
```

for v1.

A simpler implementation may create an assignment as:

```
ACTIVE
```

with a future:

```
valid_from
```

and allow runtime evaluation to enforce the start time.

That avoids making exact activation timing dependent on a scheduler.

* * *

# 15\. Recommendation for Future-Dated Assignment Design

My preferred security/runtime approach is:

```
Approval / onboarding prerequisites outstanding
    → PENDING

Prerequisites satisfied
    → ACTIVE

Future valid_from
    → Runtime prevents use until valid_from
```

Therefore:

```
PENDING
```

should primarily represent unresolved workflow prerequisites.

A future date by itself does not necessarily require a PENDING state.

This makes:

```
AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB
```

optional rather than security-critical.

* * *

# 16\. Temporary Acting Role Example

Example:

```
Existing user:
BANK_REGIONAL_MANAGER

Temporary role:
BANK_BRANCH_MANAGER

Scope:
MUMBAI_BRANCH

valid_from:
2026-10-01

valid_until:
2026-10-31
```

During October:

```
BANK_REGIONAL_MANAGER
+
BANK_BRANCH_MANAGER
```

may both contribute Authorization according to their respective scopes.

At expiry:

```
current UTC >= 2026-10-31 boundary
```

the temporary assignment stops contributing access immediately.

Background processing then changes:

```
BANK_BRANCH_MANAGER assignment
ACTIVE → EXPIRED
```

The permanent Regional Manager assignment remains unchanged.

* * *

# 17\. Pending Assignments

An assignment may remain:

```
PENDING
```

while waiting for:

```
Identity activation

Approval

Administrative validation

Required scope creation

Other workflow prerequisites
```

A `PENDING` assignment must never grant effective access.

* * *

# 18\. Stale Pending Assignment Review

## Optional Job

```
AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB
```

Purpose:

```
Identify assignments that have remained PENDING
for longer than the expected workflow duration.
```

Examples:

```
Invitation never completed

Approval never completed

Workflow failed midway

Required scope never created
```

Potential actions:

```
Alert administrator

Flag for investigation

Write operational metric

Reconcile with owning workflow

Expire/revoke only if policy clearly defines the action
```

## Important

The job should not blindly revoke every old `PENDING` assignment.

Different workflows may have different lifecycle expectations.

## Recommendation

```
Optional / future
```

until Approval and other workflow modules are fully designed.

* * *

# 19\. `user_role_assignment_scopes`

Relevant fields:

```
status
assigned_at
revoked_at
revoke_reason
```

Statuses:

```
ACTIVE
REVOKED
```

## Background Processing Requirement

No normal time-based recurring job is required.

Scope lifecycle changes happen synchronously.

Example:

```
User no longer manages BANK_B

BANK_B scope:
ACTIVE → REVOKED
```

must be applied immediately through an authorized administrative flow.

Temporary validity is inherited from the parent:

```
user_role_assignments.valid_from
user_role_assignments.valid_until
```

Therefore scope rows do not currently need their own expiry job.

## Recommendation

```
No recurring scope-expiry job required.
```

* * *

# 20\. Scope Consistency Reconciliation

Although no recurring scope expiry job is needed, reconciliation should detect conditions such as:

```
Scope = ACTIVE
Parent Assignment = REVOKED
```

or:

```
Scope = ACTIVE
Parent Assignment = EXPIRED
```

or:

```
Scope = ACTIVE
Parent Assignment = PENDING
```

or:

```
BRANCH scope hierarchy no longer matches
Tenant / Region structure
```

These belong to:

```
AUTHORIZATION_STATE_RECONCILIATION_JOB
```

* * *

# 21\. `role_assignment_rules`

Relevant fields:

```
status
revoked_at
updated_at
```

Statuses:

```
ACTIVE
REVOKED
```

## Background Processing Requirement

No recurring lifecycle job is required.

Assignment-rule creation/revocation is an explicit administrative policy change.

Example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

may be:

```
ACTIVE → REVOKED
```

synchronously.

Revoking the rule prevents:

```
Future assignments
```

but does not automatically revoke existing:

```
user_role_assignments
```

## Recommendation

```
No recurring lifecycle job required.
```

* * *

# 22\. Authorization State Reconciliation

A broader safety-net job is recommended:

```
AUTHORIZATION_STATE_RECONCILIATION_JOB
```

Purpose:

```
Detect inconsistent or impossible Authorization state.
```

Examples:

```
ACTIVE user-role assignment
+
Role = INACTIVE
```

```
ACTIVE role_permission
+
Permission = INACTIVE
```

```
ACTIVE assignment scope
+
Parent assignment = REVOKED
```

```
ACTIVE assignment scope
+
Parent assignment = EXPIRED
```

```
ACTIVE scoped role assignment
+
No ACTIVE eligible scope
```

```
Role assignment status = ACTIVE
+
valid_until < current UTC
```

```
PENDING assignment
+
No identifiable outstanding workflow
for excessive time
```

```
BRANCH scope
+
Branch no longer belongs to stored region
```

```
REGION scope
+
Region no longer belongs to stored tenant
```

The job should primarily:

```
Detect

Alert

Audit / Log

Repair only when the repair rule is unambiguous
```

It should not silently make risky Authorization decisions.

* * *

# 23\. Safe Automatic Reconciliation

Some repairs are deterministic.

Example:

```
Assignment:
status = ACTIVE

valid_until < current UTC
```

Safe repair:

```
status = EXPIRED
```

Another example:

```
Scope = ACTIVE

Parent Assignment = REVOKED
```

Runtime already ignores the scope.

The reconciliation job may:

```
Alert
```

rather than automatically rewriting history unless policy explicitly requires it.

General rule:

```
Unambiguous lifecycle normalization
    → may repair automatically

Business-policy ambiguity
    → detect + alert
```

* * *

# 24\. Authorization Cache Is Not a Cron Job

Permission and assignment changes require immediate cache invalidation.

Examples:

```
Permission granted/revoked

Role assignment activated/revoked

Scope added/revoked

Role-assignment rule changed
```

These should trigger event/request-driven invalidation.

Do **not** implement:

```
AUTHORIZATION_CLEAR_CACHE_CRON_JOB
```

as the normal consistency mechanism.

The primary model is:

```
Authorization mutation
        ↓
Database commit
        ↓
Version/state change
        ↓
Cache invalidation
```

The cache TTL remains only a fallback.

* * *

# 25\. Permission Versioning Does Not Need a Background Job

When:

```
role_permissions
```

changes:

```
roles.permission_version
```

must be incremented synchronously.

Example:

```
BANK_HR_HEAD
permission_version = 8

USER.DELETE revoked
        ↓

permission_version = 9
```

No cron job should later discover and increment the version.

That would create an unsafe freshness window.

* * *

# 26\. Entity Summary Matrix

| Entity | Needs Background Job? | Job / Handling |
| --- | --- | --- |
| `roles` | No | Lifecycle changes are administrative/request-driven |
| `permissions` | No | Permission lifecycle is release/admin driven |
| `role_permissions` | No | Grant/revoke + permission-version change happens synchronously |
| `user_role_assignments` | **Yes** | Expire elapsed temporary assignments; optional scheduled activation and stale-pending review |
| `user_role_assignment_scopes` | No direct job | Scope changes synchronous; reconciliation safety net |
| `role_assignment_rules` | No | Rule lifecycle is administrative/request-driven |

* * *

# 27\. Recommended Initial Jobs

For the first Authorization implementation:

## Mandatory

```
1. AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
```

## Recommended Safety Net

```
2. AUTHORIZATION_STATE_RECONCILIATION_JOB
```

## Optional / Workflow Dependent

```
3. AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB

4. AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB
```

This means Authorization needs significantly fewer scheduled jobs than Identity.

* * *

# 28\. Suggested Scheduling

| Job | Suggested Schedule |
| --- | --- |
| Role assignment expiry | Every 5 minutes |
| Scheduled role activation | Every 5 minutes, if implemented |
| Authorization-state reconciliation | Hourly |
| Stale pending assignment review | Daily |

The exact frequency should be runtime configuration where operational tuning is genuinely useful.

* * *

# 29\. Background Job Configuration

Some Authorization job-related runtime configuration has already been identified.

Recommended values include:

```
AUTHORIZATION_ASSIGNMENT_EXPIRY_JOB_ENABLED

AUTHORIZATION_ASSIGNMENT_EXPIRY_JOB_INTERVAL_MINUTES

AUTHORIZATION_ASSIGNMENT_EXPIRY_BATCH_SIZE
```

If we implement additional jobs, add:

```
AUTHORIZATION_SCHEDULED_ASSIGNMENT_ACTIVATION_JOB_ENABLED

AUTHORIZATION_SCHEDULED_ASSIGNMENT_ACTIVATION_JOB_INTERVAL_MINUTES

AUTHORIZATION_STATE_RECONCILIATION_JOB_ENABLED

AUTHORIZATION_STATE_RECONCILIATION_JOB_INTERVAL_MINUTES

AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB_ENABLED
```

We should avoid making every schedule configurable unless operations genuinely need to tune it.

* * *

# 30\. Job Idempotency

Every Authorization background job must be idempotent.

Example:

```
Assignment already EXPIRED
        ↓
Expiry job runs again
        ↓
No harmful change
```

Conditional update:

```sql
UPDATE user_role_assignments
SET
    status = 'EXPIRED',
    updated_at = SYSUTCDATETIME()
WHERE status = 'ACTIVE'
  AND valid_until IS NOT NULL
  AND valid_until <= SYSUTCDATETIME();
```

Equivalent transactional/ORM logic may be used.

The job must only update records still eligible for transition.

* * *

# 31\. Batch Processing

Assignment expiry should operate in batches.

Use:

```
AUTHORIZATION_ASSIGNMENT_EXPIRY_BATCH_SIZE
```

to avoid:

```
Updating a very large number of assignments
in one long SQL transaction
```

Recommended pattern:

```
Find eligible batch
        ↓
Process
        ↓
Commit
        ↓
Continue until batch exhausted
```

* * *

# 32\. Concurrency

Jobs may run while an administrator or workflow is changing the same assignment.

Example:

```
Expiry worker loads:

Assignment = ACTIVE
valid_until <= now
```

at the same moment:

```
Administrator revokes assignment
```

The background transition must be conditional.

Conceptually:

```sql
UPDATE user_role_assignments
SET status = 'EXPIRED'
WHERE user_role_assignment_id = @AssignmentId
  AND status = 'ACTIVE'
  AND valid_until <= SYSUTCDATETIME();
```

If the request already changed:

```
status = REVOKED
```

the expiry job must not overwrite it.

* * *

# 33\. Cache Invalidation During Jobs

When a job performs an effective Authorization state transition:

```
ACTIVE → EXPIRED
```

the affected user's Authorization cache must be invalidated.

Flow:

```
Assignment expired by job
        ↓
SQL transaction committed
        ↓
User Authorization cache invalidated
        ↓
Audit / observability event
```

Runtime Authorization already treats the elapsed assignment as ineffective, but cache invalidation ensures cached effective state remains synchronized.

* * *

# 34\. Auditing Background Jobs

Not every housekeeping scan requires a compliance audit event.

Security-relevant transitions should be considered for audit.

Example:

```
AUTHORIZATION.ROLE_ASSIGNMENT_EXPIRED
```

Operational execution should always be observable through:

```
Logs

Metrics

Tracing

Alerts
```

Recommended metrics:

```
records_scanned

records_updated

records_failed

duration

retry_count

last_success_time

last_failure_time
```

* * *

# 35\. Job Failure Handling

Job failure must not weaken Authorization security.

Example:

```
AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
fails for 30 minutes
```

Still:

```
An assignment whose valid_until has elapsed
must not grant access
```

because runtime Authorization independently checks:

```
valid_until
```

Likewise:

```
Role INACTIVE
Permission INACTIVE
Assignment REVOKED
Scope REVOKED
Rule REVOKED
```

must be respected synchronously regardless of job health.

* * *

# 36\. Distributed Execution

If multiple application/worker instances exist, avoid harmful duplicate execution.

Possible controls:

```
BullMQ job locking

Distributed lock

Single scheduled producer

Database conditional updates

Idempotent processing
```

Idempotency remains required even when distributed locking is used.

* * *

# 37\. Approval Integration

When the future Approval module is introduced:

```
Role Assignment = PENDING
        ↓
Approval Workflow
        ↓
APPROVED
        ↓
Assignment becomes eligible for ACTIVE
```

Approval lifecycle jobs such as:

```
Approval expiry
Approval reminder
Escalation
```

belong to the Approval module.

Do not add those jobs to Authorization.

Authorization only owns:

```
PENDING assignment state
Activation after approved prerequisite
Effective authorization after activation
```

* * *

# 38\. Identity Integration

Invitation-originated assignments may remain:

```
PENDING
```

until Identity activation completes.

Identity owns:

```
Invitation expiry

User activation

MFA activation
```

Authorization owns:

```
Role assignment lifecycle
```

Therefore Identity jobs should not directly update Authorization SQL tables.

Module interaction should occur through the approved module contract/event/application flow.

* * *

# 39\. Temporary Delegation Example

Scenario:

```
Branch Manager goes on one-month leave
```

Bank HR Head assigns:

```
User U500
        ↓
BANK_BRANCH_MANAGER
        ↓
Branch = PUNE
        ↓
valid_from = 01 Oct
valid_until = 31 Oct
        ↓
source_type = TEMPORARY_DELEGATION
```

During the valid period:

```
Authorization evaluates assignment normally
```

After `valid_until`:

```
Runtime:
Assignment ineffective immediately
```

Then:

```
AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
        ↓
status = EXPIRED
        ↓
cache invalidation
        ↓
audit / operational event
```

No special temporary-role cleanup job is required.

* * *

# 40\. Final Recommended Architecture

Authorization background processing should remain intentionally small:

```
Request-Time Authorization
        ↓
Always authoritative

        +

Role Assignment Expiry Job
        ↓
Persisted status normalization

        +

Authorization Reconciliation Job
        ↓
Safety-net consistency checking

        +

Optional Workflow Jobs
        ↓
Scheduled activation / stale pending review
```

The key rule is:

> Background jobs may make Authorization data cleaner, more accurate, and operationally consistent, but no user should gain or retain access merely because a scheduled job has not run yet.

* * *

# 41\. Final Job Classification

## Must Implement

```
AUTHORIZATION_EXPIRE_ROLE_ASSIGNMENTS_JOB
```

## Strongly Recommended

```
AUTHORIZATION_STATE_RECONCILIATION_JOB
```

## Optional

```
AUTHORIZATION_ACTIVATE_SCHEDULED_ROLE_ASSIGNMENTS_JOB

AUTHORIZATION_STALE_PENDING_ASSIGNMENT_REVIEW_JOB
```

## Not Required

```
Role expiry job

Permission expiry job

Role-permission expiry job

Scope expiry job

Role-assignment-rule expiry job

Permission-version cron job

Periodic cache-clearing cron job
```

Those states are administrative, request-driven, or inherited from the parent assignment and should not be managed by scheduled jobs.
