---
pageId: "118128740"
title: "3.4.5.1. Tenant Metadata and Bank Identity Utilities"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:32:44.473Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118128740/3.4.5.1.+Tenant+Metadata+and+Bank+Identity+Utilities"
parentId: "6488066"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.5. Tenant Management Service"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.5.1. Tenant Metadata and Bank Identity Utilities

**Approved design —** 2026-10-18

## 1\. Owning ports

```typescript
interface TenantProspectPort {
 createInTransaction(uow:SqlUnitOfWork,input:ValidatedBankInput):Promise<BankIdentity>;
 resolveSubmissionMetadataInTransaction(uow:SqlUnitOfWork,input:MetadataSelectors):Promise<FrozenTierAndReferences>;
 readScoped(input:AuthorizedProspectReference):Promise<BankProjection>;
}
interface CataloguePort { list(input:BoundedCatalogueQuery):Promise<CataloguePage>; mutateInTransaction(uow:SqlUnitOfWork,input:AuthorizedCatalogueChange):Promise<CatalogueEntry>; }
```

Validated/Authorized types are trusted in-process values, never client claims; owning service verifies current principal. BankIdentity stores permanent UUID/code. Atomic SQL sequence allocation and registration unique constraint prevent duplicate creation. Reference discriminator/status and complete tier coverage validated under shared catalogue gates. Sales-owned lead source dispatch uses its typed port.

## 2\. Transactions and ownership

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

## 3\. Operational tenancy remains separate

A PROSPECT organisation cannot satisfy operational tenant/region/branch authorization or enable bank-user invitations. No operational schema, region or branch is provisioned. Existing external-role unavailable contracts remain until the full tenant hierarchy/onboarding design exists.

## Tenant resolver and baseline prerequisite

Operational tenant resolver treats PROSPECT as non-operational and retains existing4001/4002 meanings. Rewrite the prototype tenants shape only in the explicitly open baseline after verifying no real persisted tenant data/FK dependants are lost. An empty local table is not evidence that every deployed database is empty; retained environments require reviewed forward migrations. Remove unprotected mock creation routes rather than leaving a second bypass.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.
