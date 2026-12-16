---
pageId: "90013702"
title: "3.4.11.2. Background Jobs & Lifecycle Processing"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-23T05:28:31.070Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90013702/3.4.11.2.+Background+Jobs+Lifecycle+Processing"
parentId: "7208961"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.11. Audit & Compliance Service"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.11.2. Background Jobs & Lifecycle Processing

|  |
| --- |

# 1\. Purpose

This document defines the background jobs required by the Audit module to manage:

```text
Active Audit retention

Active-to-archive processing

Archive verification

Controlled deletion from Cosmos

Archive retention

Permanent archive deletion

Audit lifecycle reconciliation

Failed Audit publication recovery

Operational consistency
```

Audit differs from modules such as Identity, Authorization, and Notifications because:

```text
audit_events
```

are immutable.

There are no normal lifecycle transitions such as:

```text
ACTIVE → EXPIRED

PENDING → COMPLETED

PROCESSING → FAILED
```

on the Audit event itself.

Instead, Audit background processing manages the lifecycle of:

```text
Where immutable Audit data is stored

How long it is retained

When it becomes eligible for archive

Whether archive completed successfully

When active copies may be deleted

When archived copies may be permanently deleted
```

* * *

# 2\. Core Principle

Audit must distinguish between:

```text
Normal Audit Ingestion
        vs
Scheduled Lifecycle Processing
```

## Normal Audit Ingestion

Audit events are created through:

```text
Business Module
        ↓
Durable Publication / Outbox
        ↓
Audit Publisher
        ↓
Audit Ingestion Worker
        ↓
Cosmos DB
```

This is:

```text
Queue / Worker Driven
```

and should not depend on a recurring cron job scanning for newly generated Audit events.

Normal ingestion includes:

```text
Audit event validation

PII protection

IP protection

Payload-size validation

Partition-key generation

Idempotency

Cosmos persistence
```

* * *

## Scheduled Lifecycle Processing

Scheduled jobs are used for:

```text
Archival eligibility

Active retention

Archive retention

Archive verification

Safe deletion

Lifecycle reconciliation
```

Therefore:

> Audit cron/background jobs manage retention and operational recovery. They do not replace the normal durable event-ingestion path.

* * *

# 3\. Why Audit Background Jobs Are Required

Audit requires background processing because the platform has explicitly defined:

```text
5 Years Active Cosmos Retention

+

2 Years Azure Blob Archive Retention

=

7 Years Total Retention
```

and:

```text
Archive must succeed
before Cosmos deletion is allowed.
```

Jobs are therefore required for:

```text
Finding Audit periods that reached active retention

Writing immutable Audit data to Azure Blob

Verifying archive completeness

Removing verified archived data from active Cosmos

Removing archive data after archive retention

Detecting incomplete archive workflows

Detecting ingestion failures/backlog

Reconciling Audit lifecycle state

Operational monitoring
```

Audit jobs primarily provide:

```text
Retention

Archival

Recovery

Reconciliation
```

* * *

# 4\. Recommended Job Infrastructure

Audit should use the same shared background-processing infrastructure used by other platform modules:

```text
Azure Service Bus
+
BullMQ / Worker Infrastructure
```

Jobs must be:

```text
Idempotent

Retryable

Observable

Batch-oriented

Safe under concurrent execution

Partition-aware

Tenant-aware where applicable

Correlation-aware

Audited where compliance-significant
```

The shared platform owns:

```text
Scheduling Infrastructure

Worker Execution

Queue Infrastructure

Retries

Dead-Letter Handling

Distributed Locking

Metrics

Tracing

Operational Alerts
```

Audit owns:

```text
Archive eligibility

Archive processing

Archive verification

Retention eligibility

Controlled Audit deletion

Audit-specific reconciliation

Audit lifecycle events
```

* * *

# 5\. Audit Background Job Catalogue

Recommended Audit jobs:

| Job Name | Purpose | Recommended Frequency |
| --- | --- | --- |
| `AUDIT_ACTIVE_ARCHIVAL_JOB` | Archives eligible Audit events that reached the configured active-retention boundary | Daily |
| `AUDIT_ACTIVE_RETENTION_DELETION_JOB` | Deletes Cosmos Audit events only after successful and verified archival | Daily, after archival |
| `AUDIT_ARCHIVE_RETENTION_DELETION_JOB` | Permanently deletes archived Audit files after the configured archive-retention period | Daily / Weekly |
| `AUDIT_LIFECYCLE_RECONCILIATION_JOB` | Detects incomplete, inconsistent, or failed Audit archival/retention state | Daily |
| `AUDIT_INGESTION_RECOVERY_JOB` | Detects/requeues stale durable Audit publication work not progressing through normal ingestion | Every 5–15 minutes / Safety Net |

For the first release:

```text
Must Implement:

1. AUDIT_ACTIVE_ARCHIVAL_JOB

2. AUDIT_ACTIVE_RETENTION_DELETION_JOB

3. AUDIT_ARCHIVE_RETENTION_DELETION_JOB

4. AUDIT_LIFECYCLE_RECONCILIATION_JOB
```

Safety net:

```text
5. AUDIT_INGESTION_RECOVERY_JOB
```

if the shared durable outbox/queue infrastructure does not already provide equivalent stale-publication recovery.

* * *

# 6\. Audit Lifecycle Overview

Conceptually:

```text
Audit Event
        ↓
Cosmos DB
        ↓
5-Year Active Retention
        ↓
AUDIT_ACTIVE_ARCHIVAL_JOB
        ↓
Azure Blob Archive
        ↓
Archive Verification
        ↓
AUDIT_ACTIVE_RETENTION_DELETION_JOB
        ↓
Delete Active Cosmos Copy
        ↓
2-Year Archive Retention
        ↓
AUDIT_ARCHIVE_RETENTION_DELETION_JOB
        ↓
Permanent Deletion
```

At every stage:

```text
Failure
    ↓
Do Not Advance Destructive Lifecycle Step
```

* * *

# 7\. `AUDIT_ACTIVE_ARCHIVAL_JOB`

Purpose:

```text
Find Audit data that has reached the configured
active-retention boundary and copy it to Azure Blob.
```

Initial active retention:

```text
AUDIT_ACTIVE_RETENTION_YEARS = 5
```

The period is configurable.

* * *

# 8\. Archival Eligibility

Eligibility should be based on:

```text
occurred_at
```

because:

```text
occurred_at
```

represents when the auditable action actually happened.

Conceptually:

```text
occurred_at
<
current UTC - AUDIT_ACTIVE_RETENTION_YEARS
```

However, archival should normally be processed by:

```text
Completed Monthly Partition / Period
```

rather than arbitrary individual events.

Example:

```text
Current Date:
2031-10-01

Eligible Audit Period:
September 2026
```

This naturally aligns with the Audit partition strategy:

```text
<tenant-or-platform>|<yyyyMM>
```

and archive layout:

```text
audit/<year>/<month>/<tenant-or-platform>/
```

* * *

# 9\. Prefer Period-Based Archival

Because Audit partitions are monthly:

```text
tenant-123|202609

tenant-456|202609

platform|202609
```

archive processing should normally operate on:

```text
Tenant / Platform Scope
+
Completed Month
```

Example:

```text
tenant-123
+
202609
```

rather than:

```text
random individual documents
```

This simplifies:

```text
Record counting

Archive paths

Integrity verification

Replay/recovery

Deletion verification

Operational reporting
```

* * *

# 10\. Active Archive Processing Flow

Recommended flow:

```text
Find Eligible Scope/Month
        ↓
Claim Archive Work
        ↓
Read Audit Documents
        ↓
Process in Batches
        ↓
Serialize as JSONL
        ↓
Compress using GZIP
        ↓
Write Azure Blob
        ↓
Generate Manifest
        ↓
Generate Checksum
        ↓
Verify Archive
        ↓
Record Operational Completion
```

Only after:

```text
Verification = SUCCESS
```

may the data become eligible for active-store deletion.

* * *

# 11\. Archive File Layout

Use the already-approved structure:

```text
audit/
    <year>/
        <month>/
            <tenant-or-platform>/
```

Example:

```text
audit/2026/09/tenant-123/
```

Potential files:

```text
audit-events-001.jsonl.gz

audit-events-002.jsonl.gz

manifest.json
```

Platform:

```text
audit/2026/09/platform/
```

* * *

# 12\. Archival Batching

Archival must use:

```text
AUDIT_ARCHIVE_BATCH_SIZE
```

and where implemented:

```text
AUDIT_ARCHIVE_MAX_FILE_RECORDS
```

Example:

```text
5,000 records
        ↓
Read Batch
        ↓
Stream to Archive Serializer
```

Avoid:

```text
Loading an entire month
for a large tenant into memory
```

before generating an archive.

* * *

# 13\. Streaming Archive Generation

Prefer:

```text
Cosmos Batch/Page
        ↓
Streaming JSONL Serialization
        ↓
GZIP
        ↓
Azure Blob
```

rather than:

```text
Read all documents
        ↓
Build one giant in-memory JSON array
```

This makes archive processing safer as Audit volume grows.

* * *

# 14\. Archive Integrity Verification

Before an active Audit period is considered archived, verify at minimum:

```text
Archive Blob Exists

Expected File(s) Exist

Expected Record Count

Archived Record Count

Checksum / Integrity Value

Manifest Exists

Correct Tenant / Platform Scope

Correct Year / Month
```

Conceptually:

```text
Source Count:
30,000

Archived Count:
30,000

Checksum:
Valid
```

Result:

```text
Archive Verified
```

* * *

# 15\. Archive Verification Failure

Example:

```text
Source:
30,000 records

Archive:
29,998 records
```

Result:

```text
VERIFICATION FAILED
```

Action:

```text
Do Not Delete Cosmos Data

Log Failure

Metric Increment

Alert Operations

Retry / Rebuild Archive
```

No destructive retention action may proceed.

* * *

# 16\. Archival Idempotency

The archival job must be safe if executed repeatedly for the same:

```text
tenant/platform
+
yearMonth
```

Example:

```text
Job archives tenant-123|202609
        ↓
Worker crashes after Blob upload
but before local completion handling
        ↓
Job executes again
```

The second execution must not create uncontrolled duplicate archive data.

Possible controls include:

```text
Deterministic Archive Path

Deterministic Batch/File Identity

Manifest Status

Checksum Verification

Distributed Lock

Archive Work Identifier
```

Idempotency remains required even if distributed locking is also used.

* * *

# 17\. Archive Job Audit Event

Successful batch/period archival may generate:

```text
AUDIT_ARCHIVAL_COMPLETED
```

Do not create:

```text
One Audit event per archived Audit event
```

Example:

```text
50,000 Audit Events Archived
        ↓
1 AUDIT_ARCHIVAL_COMPLETED
```

Metadata may include:

```text
archive_year_month

tenant_scope

record_count

file_count

archive_reference

started_at

completed_at
```

The event should not contain:

```text
Archived payloads themselves
```

* * *

# 18\. Avoid Archival Audit Recursion

An important lifecycle rule:

```text
AUDIT_ARCHIVAL_COMPLETED
```

is itself a new Audit event.

That event:

```text
occurred_at = current time
```

and therefore begins its own normal:

```text
5-year active retention
```

It does not belong to the historical period that was just archived.

Example:

```text
Archiving September 2026 in September 2031
        ↓
AUDIT_ARCHIVAL_COMPLETED occurs September 2031
        ↓
Stored in 203109 partition
```

Therefore archival does not create recursive writes into the partition being deleted.

* * *

# 19\. `AUDIT_ACTIVE_RETENTION_DELETION_JOB`

Purpose:

```text
Delete active Cosmos Audit events
only after successful archival and verification.
```

This is intentionally separate from:

```text
AUDIT_ACTIVE_ARCHIVAL_JOB
```

because:

```text
Archive
```

and:

```text
Delete
```

have different risk profiles.

* * *

# 20\. Why Archive and Delete Should Be Separate

Correct:

```text
Archive Job
        ↓
Archive Verified
        ↓
Persist Operational Verification State
        ↓
Separate Delete Job
        ↓
Delete Cosmos Copy
```

Avoid:

```text
Write Blob
        ↓
Immediately delete Cosmos documents
inside the same uncontrolled loop
```

Separating them provides:

```text
Recovery Window

Verification Boundary

Operational Visibility

Safer Retry

Clearer Compliance Control
```

* * *

# 21\. Active Delete Eligibility

Before active data can be deleted:

```text
Active retention elapsed

Archive completed

Archive verified

Manifest valid

Record count verified

Checksum verified

Scope/period match confirmed
```

All must be true.

Conceptually:

```text
archive_status = VERIFIED
```

is required operationally.

Audit event documents themselves are not updated with this state.

* * *

# 22\. No Audit Event Mutation

Do not mark individual Audit events:

```text
archived = true
```

or:

```text
archive_status = COMPLETE
```

inside the immutable Cosmos document.

That would violate:

```text
UPDATE → Never
```

Archive workflow state belongs to:

```text
Operational job state

Archive manifest

Worker/checkpoint infrastructure
```

not the immutable event.

* * *

# 23\. Active Cosmos Deletion

Deletion should occur:

```text
In bounded batches
```

using the exact:

```text
tenant/platform scope
+
monthly partition
```

that was successfully archived.

Before each destructive batch:

```text
Verify Archive Reference Again
```

where appropriate.

The deletion job must not accept arbitrary:

```text
event IDs supplied by a user
```

as a generic delete capability.

* * *

# 24\. Partial Delete Recovery

Example:

```text
30,000 records verified archived

Delete Batch 1:
5,000 → success

Delete Batch 2:
5,000 → success

Delete Batch 3:
fails
```

Safe behavior:

```text
Previously deleted events remain archived safely

Remaining Cosmos events remain intact

Retry deletion for remaining exact scope
```

The job must not require restoring already deleted active records.

The archive remains the authoritative retained copy for the archived period.

* * *

# 25\. Active Retention Deletion Audit Event

After a complete scope/month has been successfully removed from Cosmos:

```text
AUDIT_ACTIVE_RETENTION_DELETION_COMPLETED
```

may be emitted.

Again:

```text
One lifecycle event per meaningful batch/period
```

not:

```text
one event per deleted document
```

* * *

# 26\. `AUDIT_ARCHIVE_RETENTION_DELETION_JOB`

Purpose:

```text
Permanently delete Audit archive data
after the configured archive-retention period.
```

Initial:

```text
AUDIT_ARCHIVE_RETENTION_YEARS = 2
```

The period remains configurable.

* * *

# 27\. Archive Retention Timeline

Example:

```text
Audit Event Occurred:
September 2026

Active Cosmos:
through September 2031

Archive:
September 2031 onward

Archive Retention:
2 additional years

Permanent Deletion Eligible:
September 2033
```

Conceptually:

```text
5 Years Active
+
2 Years Archive
=
7 Years Total
```

* * *

# 28\. Archive Delete Eligibility

Archive artifacts are eligible when:

```text
Archive retention elapsed

Archive scope/period clearly identified

No earlier-than-policy deletion

Lifecycle processing is authorized
```

No application user directly invokes:

```text
Delete this archived Audit file
```

as ordinary application functionality.

* * *

# 29\. Permanent Archive Deletion

Possible target artifacts include:

```text
*.jsonl.gz

manifest.json

associated archive metadata
```

Deletion must remove the complete approved archive unit only after eligibility is confirmed.

Do not leave:

```text
partial archive fragments
```

unless the retention process deliberately records and reconciles them.

* * *

# 30\. Archive Retention Deletion Audit Event

Successful archive deletion may emit:

```text
AUDIT_ARCHIVE_RETENTION_DELETION_COMPLETED
```

The event should record only lifecycle summary context.

Example metadata:

```text
archive_period

tenant_scope

file_count

deletion_reason = RETENTION_EXPIRED
```

Do not retain the deleted historical Audit content inside this event.

That would defeat the retention policy.

* * *

# 31\. Retention Event Does Not Preserve Deleted PII

After the 7-year lifecycle completes, a retention summary event must not re-copy:

```text
Emails

IP Addresses

Device IDs

Historical Changes

Original Metadata
```

from the deleted data.

The lifecycle Audit event should prove:

```text
that retention processing occurred
```

without reconstructing the content that policy required the platform to delete.

* * *

# 32\. `AUDIT_LIFECYCLE_RECONCILIATION_JOB`

Purpose:

```text
Detect incomplete or inconsistent Audit
archive/retention processing.
```

Recommended frequency:

```text
Daily
```

For a low-volume Year-1 platform, daily reconciliation is sufficient.

* * *

# 33\. Reconciliation Scenarios

Examples:

```text
Retention-eligible period
but no archive exists
```

```text
Archive Blob exists
but manifest is missing
```

```text
Manifest exists
but checksum verification fails
```

```text
Source count
!=
archive count
```

```text
Archive verified
but Cosmos copy remains long after expected deletion
```

```text
Cosmos data deleted
but required archive cannot be located
```

```text
Archive exceeded archive retention
but was not deleted
```

```text
Same archive scope generated conflicting manifests
```

```text
Audit publication backlog exceeds threshold
```

* * *

# 34\. Reconciliation Behavior

The reconciliation job should primarily:

```text
Detect

Log

Metric

Alert

Queue deterministic recovery
```

It must not blindly perform destructive repair.

Example:

```text
Archive Verified
+
Cosmos Data Still Present
        ↓
Safe Candidate:
Queue deletion workflow
```

But:

```text
Cosmos Data Missing
+
Archive Missing
        ↓
Critical Incident
```

not:

```text
Automatically mark successful
```

* * *

# 35\. Reconciliation Must Respect Immutability

The reconciliation job may repair:

```text
Job state

Queue state

Archive workflow state

Manifest/checkpoint state
```

It must not modify:

```text
audit_events content
```

No:

```text
PATCH

REPLACE

UPDATE
```

should occur on immutable Audit documents.

* * *

# 36\. `AUDIT_INGESTION_RECOVERY_JOB`

Normal ingestion is queue-driven.

Primary path:

```text
Durable Outbox
        ↓
Queue / Worker
        ↓
AuditEventIngestionService
        ↓
Cosmos
```

Therefore do not create:

```text
AUDIT_INGEST_NEW_EVENTS_CRON_JOB
```

that scans business databases for Audit events.

* * *

# 37\. Ingestion Recovery Is Only a Safety Net

A safety-net job may be useful where durable Audit publication uses an outbox.

Purpose:

```text
Find durable Audit publication records
that should have progressed but remain stale.
```

Example:

```text
Outbox Event:
PENDING

Created:
20 minutes ago

No active queue processing
```

Potential action:

```text
Requeue Audit publication
```

not:

```text
Create another new Audit event identity
```

* * *

# 38\. Shared Outbox Ownership

If the platform implements:

```text
one generic shared transactional-outbox infrastructure
```

then:

```text
Outbox recovery
```

should belong to:

```text
Shared Background Infrastructure
```

not the Audit module.

In that case:

```text
AUDIT_INGESTION_RECOVERY_JOB
```

is **not required as a separate Audit cron job**.

Audit only needs to ensure:

```text
replayed Audit publication remains idempotent.
```

This decision should follow the final outbox architecture rather than duplicate recovery logic.

* * *

# 39\. DLQ Handling Is Not a Normal Cron Job

When retries are exhausted:

```text
Audit Publication
        ↓
DLQ
        ↓
Alert
        ↓
Replay / Recovery
```

Do not create:

```text
AUDIT_REPLAY_ALL_DLQ_JOB
```

running automatically every hour.

Reasons:

```text
Permanent schema problem

Missing encryption key

Malformed Audit event

Authorization/configuration issue

Persistent Cosmos issue
```

may cause the same event to fail continuously.

DLQ replay should occur:

```text
After root cause is resolved
```

through controlled operational tooling or explicitly approved recovery processing.

* * *

# 40\. Audit DLQ Severity

Audit publication loss is:

```text
High-Severity Operational Condition
```

Therefore:

```text
1 unrecoverable Audit event
```

should be visible through:

```text
Alert

Metric

Operations Dashboard
```

according to:

```text
AUDIT_DLQ_ALERT_ENABLED
```

and the configured critical threshold.

* * *

# 41\. Full IP Access Does Not Need a Cron Job

Do not implement:

```text
AUDIT_MASK_OLD_IP_JOB
```

or:

```text
AUDIT_REMOVE_FULL_IP_JOB
```

Under the approved design, each immutable Audit event already stores:

```text
ip_address_encrypted

ip_address_masked

ip_address_hash
```

The configured:

```text
AUDIT_FULL_IP_ACCESS_DAYS
```

controls:

```text
whether the query/projection layer may decrypt the full IP
```

not:

```text
whether the Audit document must be modified.
```

After the investigation window:

```text
AuditAccessProjectionService
        ↓
Returns Masked IP + Hash
```

No background mutation is necessary.

* * *

# 42\. Cryptographic Key Rotation Is Not an Audit Cron Job

Do not create:

```text
AUDIT_ROTATE_ENCRYPTION_KEY_JOB

AUDIT_ROTATE_IP_HMAC_KEY_JOB
```

Cryptographic key rotation belongs to:

```text
Platform Security / Key Management
```

New Audit events use the currently configured:

```text
AUDIT_PII_ENCRYPTION_KEY_VERSION

AUDIT_IP_HMAC_KEY_VERSION
```

Historical immutable records remain unchanged.

Historical key versions remain available according to retention/security policy.

* * *

# 43\. Schema Migration Is Not a Cron Job

Do not create:

```text
AUDIT_MIGRATE_SCHEMA_VERSION_JOB
```

when:

```text
schema_version
```

changes.

Correct:

```text
Old Event
schema_version = 1
        ↓
Remains Version 1

New Event
schema_version = 2
        ↓
Written as Version 2
```

Readers support applicable historical schema versions.

Audit immutability means:

```text
Do not rewrite historical events
merely to make them look like current schema.
```

* * *

# 44\. Audit Search Cleanup Is Not Required

Audit searches do not create operational query-history records requiring cleanup inside Cosmos.

The search action itself may produce:

```text
AUDIT_SEARCH_PERFORMED
```

which follows normal Audit retention.

Do not create:

```text
AUDIT_SEARCH_HISTORY_CLEANUP_JOB
```

unless a separate future operational search-history store is introduced.

* * *

# 45\. Export Background Processing

Audit export is:

```text
Phase 2
```

Large exports should eventually be:

```text
Asynchronous Worker Processing
```

rather than synchronous API work.

Potential future worker:

```text
AUDIT_EXPORT_PROCESSING_WORKER
```

But this is:

```text
queue-driven background work
```

not necessarily a cron job.

No Phase-1 recurring export cron is required.

* * *

# 46\. Archive Retrieval Background Processing

Archive retrieval is also:

```text
Phase 2
```

Potential flow:

```text
Archive Retrieval Requested
        ↓
Queue
        ↓
Retrieval Worker
        ↓
Locate Blob Data
        ↓
Prepare Temporary Artifact
        ↓
Notify User
```

Again:

```text
worker-driven
```

not:

```text
recurring cron polling
```

unless future design introduces scheduled discovery.

* * *

# 47\. Temporary Export/Download Cleanup

When Phase 2 export/archive retrieval is implemented, temporary artifacts may require:

```text
AUDIT_TEMP_EXPORT_CLEANUP_JOB
```

to delete expired temporary download files.

This is:

```text
Phase 2
```

and should not be implemented now because temporary-export storage/lifetime has not yet been designed.

* * *

# 48\. Job Scheduling

Recommended initial schedule:

| Job | Schedule |
| --- | --- |
| `AUDIT_ACTIVE_ARCHIVAL_JOB` | Daily |
| `AUDIT_ACTIVE_RETENTION_DELETION_JOB` | Daily after archival processing |
| `AUDIT_ARCHIVE_RETENTION_DELETION_JOB` | Daily or Weekly |
| `AUDIT_LIFECYCLE_RECONCILIATION_JOB` | Daily |
| `AUDIT_INGESTION_RECOVERY_JOB` | Every 5–15 minutes only if not provided by shared outbox infrastructure |

Since retention is measured in:

```text
Years
```

there is no business need to run archival/deletion jobs:

```text
Every minute

Every 5 minutes

Every hour
```

Daily lifecycle execution is sufficient.

* * *

# 49\. Recommended Execution Window

Because archive and retention processing may eventually scan significant historical volume, schedule the jobs during:

```text
Lower-traffic operational periods
```

where practical.

However, correctness must not depend on a particular local timezone.

Eligibility uses:

```text
UTC
```

and configured retention boundaries.

* * *

# 50\. Batch Processing

All large lifecycle jobs must operate in batches.

Examples:

```text
Archive reads

Archive file generation

Cosmos deletions

Archive deletion

Reconciliation scans
```

Use:

```text
AUDIT_ARCHIVE_BATCH_SIZE
```

and related lifecycle batch configuration.

Avoid:

```text
Read 10 million Audit events
        ↓
One transaction / one memory buffer
```

* * *

# 51\. Concurrency

Multiple worker instances may attempt to process the same:

```text
tenant/platform
+
month
```

Controls may include:

```text
Distributed Locking

Deterministic Job Identity

Archive Work Claim

Manifest State

Conditional Operational State

Deterministic Paths
```

However:

> Distributed locking does not replace idempotency.

Jobs must remain safe if duplicate execution still occurs.

* * *

# 52\. Job Identity

A useful conceptual job key is:

```text
<job-type>|<tenant-or-platform>|<yyyyMM>
```

Example:

```text
ARCHIVE|tenant-123|202609
```

This assists:

```text
Locking

Logging

Metrics

Retry

Tracing

Operational inspection
```

The exact shared job infrastructure may represent this differently.

* * *

# 53\. Tenant Awareness

Archive lifecycle processing should preserve tenant/platform boundaries.

Example:

```text
tenant-123|202609
        ↓
audit/2026/09/tenant-123/
```

Platform:

```text
platform|202609
        ↓
audit/2026/09/platform/
```

Do not merge all tenants into one archive artifact if doing so would weaken:

```text
Tenant isolation

Retrieval control

Operational recovery
```

* * *

# 54\. Audit Job Observability

Each job should emit operational telemetry such as:

```text
job_name

job_run_id

scope

year_month

started_at

completed_at

duration

records_scanned

records_archived

records_verified

records_deleted

files_created

bytes_archived

records_failed

retry_count

last_success_time

last_failure_time
```

Do not put all of this operational telemetry into immutable Audit events.

Use:

```text
Logs

Metrics

Tracing

Operational Monitoring
```

for detailed job telemetry.

* * *

# 55\. Audit Events vs Operational Job Logs

Not every job run should produce an immutable compliance Audit event.

Operational execution:

```text
Job Started

Batch 1 Processed

Batch 2 Processed

Retry 1

Worker Restarted
```

belongs in:

```text
Logs / Metrics / Tracing
```

Compliance-significant outcomes such as:

```text
Historical Audit data archived

Active retained data deleted

Expired archive permanently deleted
```

may generate:

```text
AUDIT_ARCHIVAL_COMPLETED

AUDIT_ACTIVE_RETENTION_DELETION_COMPLETED

AUDIT_ARCHIVE_RETENTION_DELETION_COMPLETED
```

This follows the same separation used by the other platform modules between operational job telemetry and significant Audit history.

* * *

# 56\. Job Failure Handling

Example:

```text
AUDIT_ACTIVE_ARCHIVAL_JOB
fails
```

Safe result:

```text
Cosmos data remains intact.
```

Example:

```text
AUDIT_ACTIVE_RETENTION_DELETION_JOB
fails halfway
```

Safe result:

```text
Archived data remains intact.

Remaining Cosmos documents remain eligible
for controlled retry.
```

Example:

```text
AUDIT_ARCHIVE_RETENTION_DELETION_JOB
fails
```

Safe result:

```text
Archive remains longer than required temporarily.
```

This is preferable to:

```text
premature deletion.
```

For destructive lifecycle processing:

> **Fail closed toward retaining data rather than deleting unverifiable data.**

* * *

# 57\. Archive Storage Failure

If Azure Blob is unavailable:

```text
Archive fails
        ↓
Do Not Delete Cosmos
        ↓
Retry
        ↓
Alert if exhausted
```

Cosmos retention may temporarily exceed:

```text
5 years
```

during an infrastructure failure.

That is safer than violating:

```text
archive-before-delete
```

requirements.

* * *

# 58\. Cosmos Delete Failure

If archive verification succeeded but Cosmos deletion fails:

```text
Archive remains valid

Cosmos data remains duplicated temporarily
```

Retry deletion later.

Do not:

```text
rebuild archive unnecessarily
```

unless reconciliation determines it is invalid.

* * *

# 59\. Archive Deletion Failure

If an archive that exceeded its total retention cannot be deleted:

```text
Alert

Retry according to infrastructure policy
```

Temporary over-retention is operationally undesirable but safer than uncontrolled under-retention.

The platform should monitor this condition.

* * *

# 60\. Reconciliation Severity

Suggested severity:

```text
Archive eligible but delayed
    → Warning

Archive verification mismatch
    → High

Deletion blocked due to missing verification
    → High

Cosmos data missing before archive verification
    → Critical

Required archive missing after active deletion
    → Critical

Audit ingestion DLQ contains event
    → Critical / High according to security policy
```

Exact operational severity mapping belongs to monitoring standards.

* * *

# 61\. No Cosmos TTL Job

Do not create:

```text
AUDIT_ENABLE_TTL_JOB
```

or rely on automatic TTL for the 5-year lifecycle.

Current policy requires:

```text
Archive
        ↓
Verify
        ↓
Delete
```

Cosmos TTL cannot independently prove that archival succeeded before deletion.

Therefore:

```text
TTL = Disabled
```

for authoritative active-retention enforcement.

* * *

# 62\. Archive Storage Lifecycle Policies

Azure Blob lifecycle-management rules may be useful for:

```text
Storage tier transitions
```

or eventually:

```text
archive expiry
```

but application-controlled permanent deletion should remain consistent with the approved Audit retention policy.

If Azure-native lifecycle deletion is later used, it must:

```text
Use the exact approved retention boundary

Be infrastructure-as-code controlled

Be tested against archive date semantics

Not conflict with application retention jobs
```

Do not run two independent deletion mechanisms without clear ownership.

For Phase 1, keep:

```text
Audit retention workflow
```

as the authoritative lifecycle process.

* * *

# 63\. Required Configuration Already Defined

The following existing Audit configuration supports these jobs:

```text
AUDIT_ARCHIVAL_ENABLED

AUDIT_RETENTION_DELETION_ENABLED

AUDIT_ACTIVE_RETENTION_YEARS

AUDIT_ARCHIVE_RETENTION_YEARS

AUDIT_ARCHIVE_BEFORE_DELETE_REQUIRED

AUDIT_ARCHIVE_CONTAINER_NAME

AUDIT_ARCHIVE_PATH_PREFIX

AUDIT_ARCHIVE_FORMAT

AUDIT_ARCHIVE_COMPRESSION_ENABLED

AUDIT_ARCHIVE_COMPRESSION

AUDIT_ARCHIVE_BATCH_SIZE

AUDIT_ARCHIVE_MAX_FILE_RECORDS

AUDIT_ARCHIVE_CHECKSUM_ENABLED

AUDIT_ARCHIVE_MANIFEST_ENABLED

AUDIT_ARCHIVE_VERIFY_BEFORE_DELETE

AUDIT_DLQ_ALERT_ENABLED
```

No separate configuration is required for:

```text
Full-IP masking jobs

Schema migration jobs

Key-rotation jobs

TTL jobs
```

because those jobs do not exist.

* * *

# 64\. Recommended Additional Non-Secret Configuration

I recommend adding only the following lifecycle/reconciliation controls to:

```text
3.3.11.2. Non-Secret Config
```

```text
AUDIT_LIFECYCLE_RECONCILIATION_ENABLED = true

AUDIT_LIFECYCLE_RECONCILIATION_BATCH_SIZE = 1000
```

If stale Audit publication recovery is Audit-owned rather than shared-outbox-owned, also add:

```text
AUDIT_INGESTION_RECOVERY_ENABLED = true

AUDIT_INGESTION_STALE_AFTER_MINUTES = 15
```

However:

```text
Do not add the ingestion-recovery configuration yet
```

if the final shared transactional-outbox implementation will already own stale-work recovery.

* * *

# 65\. Configuration We Should Not Add

Do not introduce individual cron expressions such as:

```text
AUDIT_ARCHIVAL_CRON_EXPRESSION

AUDIT_ACTIVE_DELETE_CRON_EXPRESSION

AUDIT_ARCHIVE_DELETE_CRON_EXPRESSION
```

unless operations later has a real requirement to tune schedules without deployment changes.

Initial schedules can remain:

```text
Job / Deployment Scheduler Configuration
```

rather than multiplying application environment variables.

* * *

# 66\. Audit Job Events

Recommended significant lifecycle event mapping:

| Job | Audit Event |
| --- | --- |
| Active archival succeeds | `AUDIT_ARCHIVAL_COMPLETED` |
| Verified active data deletion succeeds | `AUDIT_ACTIVE_RETENTION_DELETION_COMPLETED` |
| Archive retention deletion succeeds | `AUDIT_ARCHIVE_RETENTION_DELETION_COMPLETED` |
| Reconciliation detects issue | Operational telemetry/alert by default |
| Ingestion recovery requeues work | Operational telemetry by default |
| DLQ event exists | Alert/operations; no recursive Audit event required merely for DLQ placement |

Avoid creating new immutable Audit events for every internal retry/reconciliation action.

* * *

# 67\. Job Dependency Order

The required lifecycle ordering is:

```text
AUDIT_ACTIVE_ARCHIVAL_JOB
        ↓
Archive Verified
        ↓
AUDIT_ACTIVE_RETENTION_DELETION_JOB
```

The deletion job must never run destructively merely because:

```text
5 years elapsed.
```

It requires:

```text
5 years elapsed

AND

archive verified
```

Later:

```text
Archive Age Reaches 2 Years
        ↓
AUDIT_ARCHIVE_RETENTION_DELETION_JOB
```

* * *

# 68\. Initial Implementation Classification

## Mandatory

```text
AUDIT_ACTIVE_ARCHIVAL_JOB

AUDIT_ACTIVE_RETENTION_DELETION_JOB

AUDIT_ARCHIVE_RETENTION_DELETION_JOB

AUDIT_LIFECYCLE_RECONCILIATION_JOB
```

## Conditional Safety Net

```text
AUDIT_INGESTION_RECOVERY_JOB
```

Only if equivalent stale-outbox recovery is not already provided globally.

## Phase 2 Worker Processing

```text
AUDIT_EXPORT_PROCESSING_WORKER

AUDIT_ARCHIVE_RETRIEVAL_WORKER

AUDIT_TEMP_EXPORT_CLEANUP_JOB
```

## Not Required

```text
AUDIT_INGEST_NEW_EVENTS_CRON_JOB

AUDIT_MASK_OLD_IP_JOB

AUDIT_DELETE_FULL_IP_JOB

AUDIT_ROTATE_ENCRYPTION_KEY_JOB

AUDIT_ROTATE_IP_HMAC_KEY_JOB

AUDIT_MIGRATE_SCHEMA_VERSION_JOB

AUDIT_SEARCH_HISTORY_CLEANUP_JOB

AUDIT_ENABLE_TTL_JOB

AUDIT_REPLAY_ALL_DLQ_JOB
```

* * *

# 69\. Why There Are Few Audit Jobs

Audit has only one primary immutable document model:

```text
audit_events
```

Unlike operational modules, it does not require jobs for:

```text
Status expiry

Session state

Notification retries

Role activation

Token cleanup
```

Its lifecycle is storage-oriented:

```text
Persist
        ↓
Retain
        ↓
Archive
        ↓
Verify
        ↓
Delete Active Copy
        ↓
Retain Archive
        ↓
Delete Archive
```

That is intentionally simpler.

* * *

# 70\. Developer Guidelines

## Never Mutate an Audit Event From a Job

Do not:

```text
PATCH audit_events

UPDATE audit_events

REPLACE audit_events
```

Jobs manage storage lifecycle, not event content.

* * *

## Archive Before Delete

Never delete active Audit history because:

```text
retention age reached
```

alone.

Require:

```text
verified archive
```

first.

* * *

## Prefer Over-Retention to Under-Retention During Failure

When uncertain:

```text
Keep Data
```

rather than:

```text
Delete Data
```

until verification succeeds.

* * *

## Keep Ingestion Queue-Driven

Do not replace durable Audit publication with database polling cron jobs.

* * *

## Preserve Event Identity During Recovery

Replayed ingestion uses the original:

```text
event_id

partition_key
```

* * *

## Keep Archive Processing Idempotent

Reprocessing the same:

```text
tenant/platform + month
```

must be safe.

* * *

## Keep Jobs Partition-Aware

Use the same monthly partition model as Audit storage.

* * *

## Do Not Put Job Operational State Into Audit Events

Use:

```text
job infrastructure

manifest/checkpoints

metrics

logs
```

for operational workflow state.

* * *

## Audit Significant Lifecycle Outcomes Only

Do not create compliance events for:

```text
every page read

every retry

every file chunk

every deleted individual document
```

* * *

## Test Destructive Paths Heavily

Tests should cover:

```text
Archive succeeds

Archive fails

Partial archive

Checksum mismatch

Record-count mismatch

Archive retry

Duplicate archive execution

Active delete before verification blocked

Partial Cosmos delete

Archive delete before retention blocked

Missing archive

Conflicting manifest

Concurrent job execution

Worker crash and restart

DLQ recovery

Tenant/platform partition separation
```

* * *

# 71\. Final Architecture

Audit background processing should follow:

```text
Business / Security Event
        ↓
Durable Queue / Outbox
        ↓
Normal Audit Ingestion Worker
        ↓
Immutable Cosmos Event

5-Year Boundary
        ↓
AUDIT_ACTIVE_ARCHIVAL_JOB
        ↓
Azure Blob
        ↓
Verification
        ↓
AUDIT_ACTIVE_RETENTION_DELETION_JOB
        ↓
Remove Cosmos Copy

2 Additional Years
        ↓
AUDIT_ARCHIVE_RETENTION_DELETION_JOB
        ↓
Permanent Archive Deletion

Operational Inconsistency
        ↓
AUDIT_LIFECYCLE_RECONCILIATION_JOB
        ↓
Detect / Alert / Safe Recovery
```

* * *

# 72\. Summary

```text
Audit Background Processing
---------------------------

Normal Audit ingestion
    → Queue / Worker Driven
    → Not Cron

Active Audit archival
    → Daily

Verified active retention deletion
    → Daily after archival

Archive retention deletion
    → Daily / Weekly

Lifecycle reconciliation
    → Daily

Stale ingestion recovery
    → Shared infrastructure where possible
    → Audit safety net only if required

Audit export
    → Phase 2 Worker

Archive retrieval
    → Phase 2 Worker

Temporary export cleanup
    → Phase 2 Job
```

The governing principle is:

> **Audit events remain immutable. Background jobs move verified Audit history through its approved storage-retention lifecycle and recover operational processing failures, but they never rewrite historical Audit content. Destructive processing may occur only after the required retention and archive-verification conditions are satisfied.**

## 23 October 2026 — owner-fenced scheduled-job lease renewal

Shared runner capability, reported implemented locally on `feat/audit-request-context`; CI, deployment and Azure verification pending. Each run receives its acquired SQL lease. A job with a long step that only the lease holder may perform calls `lease.renew()` before that step. Renewal extends the unexpired, still-owned lease to `JOB_LEASE_SECONDS` from now; failure raises `ScheduledJobLeaseLostError`. Renewal cannot revive an expired lease or take over another owner’s lease.

GeoIP refresh renews after download and after validation. Ownership/fencing must remain effective for the whole run, including validation and upload; a run that has lost ownership must not continue storage side effects. Do not hold a SQL transaction around network I/O. Conditional-create uploads remain mandatory. Verify lease expiry/ownership change during long steps and that a failed renewal prevents the next step; boundary renewal alone is not proof of continuous ownership. See 3.4.11.1 Audit Module Utilities [[3.4.11.1. Audit Module Utilities]]. This documents the reported ADR-0058 addendum and introduces no new API.
