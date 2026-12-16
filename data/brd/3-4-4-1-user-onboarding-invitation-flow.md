---
pageId: "61833226"
title: "3.4.4.1. User Onboarding & Invitation Flow"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-02T03:31:03.524Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/61833226/3.4.4.1.+User+Onboarding+Invitation+Flow"
parentId: "6684673"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.4. User Management Service"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.4.1. User Onboarding & Invitation Flow

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved onboarding and recovery flow

1. Valid invitation → initial password setup → consume invitation and INVITED→REGISTERED.

2. Purpose-bound email activation MFA → REGISTERED→ACTIVE and eligible pending assignment activation through Authorization.

3. Return loginRequired=true; fresh Login + Login MFA establishes the session.

A REGISTERED user who closes the tab resumes through Login with the current password; server routes to ACTIVATION MFA rather than normal LOGIN MFA. Consumed invitation tokens never set another password. Expired activation OTP may be replaced within the 30-minute group window without resetting failed-attempt/resend budgets; later recovery requires password verification again.

* * *

Invitations are valid for **48 hours**. The activated account status is called **Active**.

The flow is split into small diagrams so invitation handling, registration, and login are easy to follow.

## 1\. User statuses during onboarding

 [image: 01-user-statuses.png]

## 2\. Open an invitation

Check whether the link is valid first, then check the user status. The Set password step follows the onboarding flow above. Login and Active-user flows are detailed below.

 [image: 02-open-invitation.png]

The **Login button** on the Registered error page redirects to the login page. This message does not include an instruction to contact Admin.

## 3\. User closes the tab after setting their password

The user becomes **Registered when the password is set successfully**, not when they reopen the invitation. Closing the tab or letting the invitation expire does not change that status.

 [image: 03-resume-registration.png]

A Registered user can also open the login page directly to resume onboarding. They do not need a new invitation.

## 4\. Active user opens an invitation

After the link-validity and user-status checks, an **Active** user follows this flow whether the invitation is valid or expired.

 [image: 04-active-user.png]

A token must be valid and unexpired, and represent a session that completed 2FA. A missing, expired, or invalid token redirects to login.

## 5\. Login and complete 2FA

This flow applies to Registered and Active users. Active users remain Active during subsequent logins.

 [image: 05-login-and-2fa.png]

Implementation note: user status must come from a trusted account or invitation record. If an invalid link cannot be associated with a user, show the generic invalid-link message with an option to log in; do not infer identity from untrusted URL parameters.

## Create-user modal integration

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. The explicitly reset fresh baseline has no legacy invitation backfill. Any retained environment requires its own forward-migration/compatibility plan; never fabricate phone numbers or departments.

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Department default selection does not alter invitation validity, OTP lifetime, token transport or the existing post-accept Login/MFA flow.

## Employee code and account-state amendment

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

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

## Joining date set by first successful activation

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

No joining-date field is added to invitation DTO. Profile-photo changes belong to the user's future self-profile workflow.
