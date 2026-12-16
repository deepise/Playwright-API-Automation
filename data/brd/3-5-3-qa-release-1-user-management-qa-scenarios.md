---
pageId: "132841474"
title: "3.5.3.QA. Release 1 User Management QA Scenarios"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-28T13:30:07.815Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/132841474/3.5.3.QA.+Release+1+User+Management+QA+Scenarios"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.QA. Release 1 User Management QA Scenarios

**Table of Contents**

> **Info**
>
> Release 1, PO-approved 2026-10-28

## 1\. Purpose

Acceptance scenarios for the Release 1 User Management contract: the flat directory, Users Summary KPIs, allowed actions, the `um2` representation version, Deactivate User (3.5.3.19 [[3.5.3.19. Deactivate User API Specification]]) and Reactivate User (3.5.3.23 [[3.5.3.23. Reactivate User API Specification]]). Shared definitions are on the 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

Each scenario states the setup, request, HTTP result, database rows and audit events.

## 2\. Scenarios

1. **Directory.** An Executive sees the whole organization; a non-Sales caller gets 403/2008; `stateId=ALL_INDIA` returns users with no state.

2. **Summary KPIs.**

    - `statusCounts` per position.

    - `active + pending + inactive` equals each count.

    - `all` equals `totalUsers`, including the root.

    - A deactivated Executive moves from `active` to `inactive`.

    - An invitee counts as `pending`.

3. **Allowed actions.**

    - The role matrices.

    - DEACTIVATED shows only REACTIVATE.

    - RESEND\_INVITATION appears only for INVITED with a PENDING or EXPIRED invitation.

4. **Evaluation order.**

    - A caller whose `USER.UPDATE` was revoked, sending a stale ETag, gets 403/2008, not 412.

    - A caller with stale MFA gets 403/2009.

    - An authorized caller with a stale version gets 412/3022.

5. **Caller-specific version.** Only the caller's allowed actions changed, so a write with the old ETag gets 412/3022.

6. **Response composition.** If Sales CRM is unavailable while the Update response is composed, the result is 503/3027. Nothing is committed, and a retry with the same `If-Match` then succeeds.

7. **Deactivate a clean Executive.** DEACTIVATED, sessions revoked, retained line, audit events.

8. **Obligations.** An owned prospect gives 409/3029. A proposed pending prospect also gives 409/3029. Nothing changes, and one refusal event is written.

9. **Manager with two Executives.** Both move to the Head (MANAGER\_DEACTIVATED plus new lines).

10. **Head SUSPENDED.** The reports go to the root.

11. **Deactivate a Head.** The reports go to the root.

12. **Root not eligible** (fixture): 409/3024, with the new message.

13. **Pending invitee report.**

     - The line moves and the invitation token is unchanged.

     - Accepting with the old token works and uses the new manager.

     - Making the new manager ineligible makes activation fail.

14. **Invited target.** The invitation is REVOKED with USER\_DEACTIVATED.

15. **Registered target.** The challenge is invalidated and the ACCEPTED invitation is kept.

16. **Concurrent prospect assignment** during deactivation is serialized: one succeeds and the other is refused.

17. **Transfer limit** exceeded: 409/3026.

18. **ACTIVE\_RESTORE, same role:**

     - ACTIVE, `activated_at` unchanged;

     - the old password gives a generic 401 and **increments** `failed_login_count`;

     - repeated old-password attempts trigger the normal lockout;

     - the 24-hour link still resets the password and clears the lockout;

     - setting the old password again is refused as reused;

     - sign-in then works.

19. **Reactivate with a role change.** ROLE\_CHANGED revoke, new ADMIN\_ASSIGNMENT, position updated.

20. **INVITATION\_RESTART from REGISTERED.**

     - INVITED, credential retired, new invitation;

     - Accept replaces the credential (INVITATION\_RESTART history);

     - sign-in starts activation MFA;

     - Verify sets `activated_at` and ACTIVE;

     - the user is never ACTIVE earlier.

21. **Retained-placement authority.**

     - The Head of the retained manager may reactivate; another Head gets 403/2008.

     - A deactivated retained manager is followed upward.

22. **Notifications disabled.** 503/3027, nothing committed, a FAILED refusal event.

23. **Provider outage after commit.** 200 with `deliveryStatus` `QUEUED`; Notifications' retry delivers later.

24. **Expired reactivation link.** Forgot password works and supersedes the link.

25. **Idempotent replay.** Same response, no second email.

26. **Wrong state.** Reactivating a non-deactivated user, or deactivating a deactivated user, gives 409/3030.

27. **Invalid role or manager:** 409/3031.

28. **Manager invites without a manager:** the invitee is placed under her.

29. **Assigned banks.** `PROSPECT_OWNER` and `PROPOSED_PROSPECT_OWNER` are both shown and labelled. My Team `assignedTenants` excludes the proposal.

30. **Reason codes.** Reason labels come from 3.5.3.21. An `OTHER` without a note is 400/0001. The note is absent from audit.

31. **No token leaks.** No token or link appears in a response, log or audit record.

## 3\. Evidence

Run on a disposable, uniquely named local database. Report local, GitHub CI, deployed and real-provider results separately. Skipped is not passed.
