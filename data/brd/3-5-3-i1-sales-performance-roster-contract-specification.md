---
pageId: "138969099"
title: "3.5.3.I1. Sales Performance Roster Contract Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-06T04:29:29.335Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138969099/3.5.3.I1.+Sales+Performance+Roster+Contract+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.I1. Sales Performance Roster Contract Specification

**Built locally 2026-11-01 on branch feat/sales-performance (BUILT).** New INTERNAL contract, PO-approved 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md T2; ADR-0067). Local validation only; GitHub CI and deployment unverified. Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-50), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D4, D8).** The contract gains a second operation, readInactiveMembers(uow?), which returns the Sales users whose account is not active, for the Sales Performance ranking only (3.5.11.37). readRoster is unchanged. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. Purpose

Sales CRM computes Sales Performance but may not read Identity or User Management tables. User Management therefore provides, in process and read-only, the current active Sales organisation. Not an HTTP route.

## 2\. Contract

| Property | Specification |
| --- | --- |
| Token | SALES\_PERFORMANCE\_ROSTER\_PORT (src/shared/directory/sales-performance-roster.ts) |
| Provider | User Management (SalesPerformanceRosterService), provided globally; consumer: Sales CRM |
| Operation | readRoster(uow?) returning RESOLVED with members, or UNAVAILABLE (a dependency could not be read). Sales CRM maps UNAVAILABLE to 503 / 4107.<br>readInactiveMembers(uow?) (IB-50, D8) returning the same outcome shape (RESOLVED with members, or UNAVAILABLE, mapped to 503 / 4107 in the same way). It returns the Sales Heads, Managers and Executives whose account is not active (INACTIVE, LOCKED, SUSPENDED or DEACTIVATED, the directory's inactive group). Only the ranking calls it, so every other read pays nothing. |

## 3\. Member

| Field | Meaning |
| --- | --- |
| userId | Normalized lower-case id |
| displayName | Identity display name |
| employeeCode | Business profile code, or null |
| positionCode | SALES\_HEAD, SALES\_MANAGER or SALES\_EXECUTIVE |
| managerUserId | The user's current ACTIVE reporting manager, or null (a Head reporting to no one, or an unplaced user). For a member returned by readInactiveMembers it is the manager that still places the user: their current ACTIVE line, else the line their deactivation ended; it may itself be an inactive user; null when no line places them. |
| joinedAt | The user's account activation time, falling back to the business profile creation time when there is none (the joining date used to order people with nothing assigned). The directory read model has no account creation date. |

## 4\. Rules

1. readRoster returns only users whose account is active and whose business position is one of the three Sales positions; inactive, pending and unprofiled users are never returned by it. readInactiveMembers (IB-50) returns the users whose business position is one of the three Sales positions and whose account is in the inactive group (INACTIVE, LOCKED, SUSPENDED, DEACTIVATED); pending and unprofiled users are not returned by either.

2. The hierarchy of readRoster is the current one (UserReportingLine ACTIVE rows), not historical. readInactiveMembers also uses the line ended by the user's deactivation when no ACTIVE line places them.

3. Each result is bounded (the Sales organisation); more than 5000 members in either result is a fault reported as UNAVAILABLE.

4. Read-only: no write, no audit event, no personal data beyond the fields above (no email, phone or account state).
