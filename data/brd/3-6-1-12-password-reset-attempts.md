---
pageId: "112164886"
title: "3.6.1.12. Password Reset Attempts"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-14T16:38:53.052Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112164886/3.6.1.12.+Password+Reset+Attempts"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.12. Password Reset Attempts

**Table of Contents**

> **Info**
>
> Reported implemented at feat/identity-public-apis @439055b. Entity documentation added from Claude's reconciliation; actual migration, locking behavior and CI require repository verification.

## 1\. Entity Name

```text
password_reset_attempts
```

## 2\. Purpose

Record account-independent Forgot Password request admission/counting for distributed IP and protected-identifier limits before user lookup. This is operational abuse-control state, not a reset credential or immutable Audit trail.

## 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| password\_reset\_attempt\_id | UNIQUEIDENTIFIER | 16 bytes | Yes | No | — | Yes | No | NEWSEQUENTIALID() | Immutable request-attempt identity |
| identifier\_hash | VARBINARY(32) | 32 bytes | No | No | — | No | No | — | HMAC-SHA-256 of normalized identifier; exactly32bytes |
| ip\_address | VARCHAR(45) | 45 chars | No | No | — | No | No | — | Canonical server-observed IP from trusted infrastructure |
| attempted\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | UTC admission timestamp |
| correlation\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | — | No | Yes | NULL | Safe request correlation |

## 4\. Example Records

| attempt ID | identifier\_hash | ip\_address | attempted\_at | correlation\_id |
| --- | --- | --- | --- | --- |
| 7ed1b478-f3d8-466f-9216-3e10eaa31703 | <32-byte synthetic HMAC> | 192.0.2.10 | 2026-10-14T15:00:00.000Z | 2efa93bb-3ab4-42ac-b29e-cac799034e67 |

## 5\. Lifecycle and Counting

- Every structurally eligible Forgot request reaches public limiter before account resolution; known/unknown/ineligible accounts are counted identically.

- Count requests in configured reset rate window by IP and protected identifier; public exceedance429/1029 with actual Retry-After.

- No status column, userId, email, reset token/hash or password. Internal confirmed-user issuance quota is a separate control.

- Decide and test throttled admission recording consistently; bound write/workload cost so repeated rejected traffic cannot create unbounded expensive work.

## 6\. Constraints

```sql
ALTER TABLE password_reset_attempts ADD CONSTRAINT CK_password_reset_attempts_identifier_hash_length
CHECK (DATALENGTH(identifier_hash) = 32);
// Illustrative SQL; verify actual migration names and current schema.
```

Required fields are NOT NULL. Validate IPv4/IPv6/canonicalization and UTC time at trusted input boundary. No account foreign key exists intentionally.

## 7\. Recommended Indexes

```sql
CREATE INDEX IX_password_reset_attempts_ip_time ON password_reset_attempts(ip_address, attempted_at);
CREATE INDEX IX_password_reset_attempts_identifier_time ON password_reset_attempts(identifier_hash, attempted_at);
CREATE INDEX IX_password_reset_attempts_time ON password_reset_attempts(attempted_at);
```

## 8\. Concurrency and Transaction Boundary

Admission, count and enforcement must be atomic across instances. A naive INSERT/COUNT with unprotected concurrent snapshots is insufficient. Use the shared SQL limiter coordination and stable ordering for IP/identifier gates; test many simultaneous same-key requests and different-key progress. Counting must not perform user lookup or reveal account existence.

## 9\. Relationships and Ownership

Identity owns this operational table. Logical correlation to request context only; no FK to users or password\_reset\_requests. Durable security Audit remains separate. No raw lookup keys cross into Notifications.

## 10\. Configuration

- IDENTITY\_PASSWORD\_RESET\_RATE\_WINDOW\_MINUTES and published per-IP/per-identifier limits.

- Existing login-attempt retention, cleanup-enabled and configured batch size govern this table.

- Effective retention must preserve all active limiter windows; unresolved PROD retention must be finalized before deployment.

- HMAC key accessed through existing Identity protected-identifier capability; key values never SQL.

## 11\. Retention Job

identity.password-reset-attempt-retention runs hourly, deletes only expired operational rows in bounded configured batches, maximum20batches/run. Observe cancellation/timeouts and emit safe cleanup metrics. Cleanup delay cannot grant credential validity; cleanup must not delete current limiter evidence.

## 12\. Security and Data Classification

- Identifier HMAC is pseudonymous, not anonymous. IP is sensitive personal/contextual data; restrict database access and telemetry.

- Use existing at-rest/in-transit protection and approved retention. Audit IP uses Audit's protected structured handling rather than raw metadata.

- No token/password/email/hash in traces/logs; correlation cannot encode user input.

## 13\. Audit and Telemetry

No immutable audit event per limiter row. Use bounded request/admission/cleanup metrics and registered security events where policy requires. Do not fabricate user IDs for unknown identifiers.

## 14\. Developer Guidelines and Acceptance

- Known/unknown identifiers counted identically before lookup.

- Concurrent requests cannot exceed admitted window through race.

- Identifier normalizer/HMAC shared with approved key builder.

- Three query-driven indexes and32bytecheck verified in actual SQL migration.

- Cleanup respects window retention and run cap.

- No raw email/token, foreign-user reference or false success on limiter outage.

## 15\. Related Specifications

Forgot Password [[3.5.1.8. Forgot Password API Specification]]

Identity lifecycle jobs [[3.4.2.2. Background Jobs & Lifecycle Processing]]

Identity non-secret configuration [[3.3.2.2. Non-Secret Config]]
