---
pageId: "69435393"
title: "3.3.2.1. Code Constants"
spaceKey: "MIDAS"
version: 29
lastModified: "2026-11-19T18:39:40.074Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/69435393/3.3.2.1.+Code+Constants"
parentId: "69206035"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.2.1. Code Constants

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved Identity constant extensions

| Constant | Approved values / rule |
| --- | --- |
| IDENTITY\_LOGIN\_RESULT | IN\_PROGRESS, SUCCESS, FAILED, ACTIVATION\_REQUIRED. ACTIVATION\_REQUIRED is terminal recovery initiation without a session; failure\_reason=NULL. |
| IDENTITY\_AUDIT\_EVENT\_TYPE additions | USER\_INVITED, USER\_REGISTERED, USER\_ACTIVATED, USER\_INVITATION\_SENT, USER\_INVITATION\_ACCEPTED, USER\_INVITATION\_RESENT, USER\_INVITATION\_REVOKED, MFA\_CHALLENGE\_RESENT. Also consolidated from entity pages 3.6.1.3, 3.6.1.4 and 3.6.1.9: PASSWORD\_CHANGE\_FAILED and PASSWORD\_REUSE\_REJECTED (Change Password refusals), and REFRESH\_TOKEN\_ISSUED (including the initial refresh token at Verify Login MFA). SESSIONS\_REVOKED\_AFTER\_PASSWORD\_CHANGE is not registered or published. |
| MFA\_FAILED | Terminal verification failure only. Existing MFA\_VERIFICATION\_FAILED history is preserved; no duplicate publications. |
| Invitation crypto / validity | SHA-256 for 32-byte high-entropy new tokens; 48-hour issuance validity. Persisted expiry is authoritative. |
| Activation group | ACTIVATION requires context\_id, credential\_version, challenge\_group\_id. Replacement carries failed attempts and resend count; group window is 30 minutes. |
| Error catalogue | 1031–1073 stable allocations; 1008 and 0004 reserved; 0005 CSRF refusal; 1020 global guard invalid session; 1043 password-change restriction. |
| Session/refresh revoke reasons and session resource (15 October 2026) | Add USER\_LOGOUT\_ALL\_SESSIONS to IDENTITY\_SESSION\_REVOKE\_REASON and IDENTITY\_REFRESH\_REVOKE\_REASON; Logout All Sessions writes it. USER\_LOGOUT\_ALL\_DEVICES is historical: still allowed, never written. Add IDENTITY\_RESOURCE\_TYPE.USER\_SESSION for SESSION\_REVOKED. |

* * *

|  |
| --- |

* * *

# Identity Module-Specific Code Constants

These are Identity-only technical/domain values and do not vary by environment.

| Constant Name | Value(s) | Description |
| --- | --- | --- |
| `IDENTITY_USER_STATUS` | `INVITED`, `REGISTERED`, `ACTIVE`, `INACTIVE`, `LOCKED`, `SUSPENDED`, `DEACTIVATED` | User lifecycle states |
| `IDENTITY_INVITATION_STATUS` | `PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`, `SUPERSEDED` | Invitation lifecycle states |
| `IDENTITY_MFA_STATUS` | `PENDING`, `VERIFIED`, `EXPIRED`, `FAILED`, `INVALIDATED`, `SUPERSEDED` | MFA challenge states |
| `IDENTITY_MFA_PURPOSE` | `ACTIVATION`, `LOGIN`, `PASSWORD_RESET`, `SENSITIVE_OPERATION` | Purpose for MFA challenge |
| `IDENTITY_MFA_CHANNEL` | `EMAIL` | Current supported MFA channel |
| `IDENTITY_DEVICE_STATUS` | `ACTIVE`, `REVOKED` | Device lifecycle |
| `IDENTITY_DEVICE_TYPE` | `DESKTOP`, `LAPTOP`, `TABLET`, `MOBILE`, `UNKNOWN` | Device classification |
| `IDENTITY_PLATFORM_TYPE` | `WEB`, `IOS`, `ANDROID` | Client platform classification |
| `IDENTITY_SESSION_STATUS` | `ACTIVE`, `LOGGED_OUT`, `REVOKED`, `EXPIRED` | Session lifecycle |
| `IDENTITY_REFRESH_TOKEN_STATUS` | `ACTIVE`, `USED`, `REVOKED`, `EXPIRED`, `REUSED` | Refresh-token lifecycle |
| `IDENTITY_PASSWORD_RESET_STATUS` | `PENDING`, `VERIFIED`, `COMPLETED`, `EXPIRED`, `INVALIDATED`, `SUPERSEDED`, `FAILED` | Password reset lifecycle |
| `IDENTITY_LOGIN_RESULT` | `IN_PROGRESS`, `SUCCESS`, `FAILED` | Login attempt outcome |
| `IDENTITY_LOGIN_FAILURE_REASON` | `INVALID_CREDENTIALS`, `UNKNOWN_IDENTIFIER`, `ACCOUNT_INACTIVE`, `ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_DEACTIVATED`, `MFA_FAILED`, `MFA_EXPIRED`, `MFA_MAX_ATTEMPTS_EXCEEDED`, `DEVICE_BLOCKED`, `RATE_LIMITED`, `SECURITY_POLICY_BLOCKED`, `AUTHENTICATION_TIMEOUT` | Internal authentication failure codes |
| `IDENTITY_LOCATION_SOURCE` | `BROWSER`, `IP_GEO`, `NATIVE_GPS`, `NONE` | Source of location information |
| `IDENTITY_PUSH_PROVIDER` | `FCM` | Current push provider |
| `IDENTITY_AUTH_METHOD` | `PASSWORD_MFA` | Current authentication method |
| `IDENTITY_REFRESH_REVOKE_REASON` | `USER_LOGOUT`, `USER_LOGOUT_OTHER_DEVICE`, `USER_LOGOUT_ALL_OTHER_DEVICES`, `USER_LOGOUT_ALL_DEVICES`, `PASSWORD_CHANGED`, `PASSWORD_RESET`, `DEVICE_REVOKED`, `SESSION_REVOKED`, `SESSION_EXPIRED`, `TOKEN_ROTATED`, `TOKEN_REUSE_DETECTED`, `TOKEN_FAMILY_COMPROMISED`, `ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_DEACTIVATED`, `ADMIN_REVOKED`, `SECURITY_POLICY`, `SUSPICIOUS_ACTIVITY`, `CREDENTIAL_VERSION_CHANGED`, `SYSTEM_MAINTENANCE`, `OTHER` | Standardized refresh-token revocation reasons<br>USER\_LOGOUT\_ALL\_SESSIONS (logout all sessions); USER\_LOGOUT\_ALL\_DEVICES retained as historical only. |
| `IDENTITY_SESSION_REVOKE_REASON` | `USER_LOGOUT_OTHER_DEVICE`, `USER_LOGOUT_ALL_OTHER_DEVICES`, `USER_LOGOUT_ALL_DEVICES`, `PASSWORD_CHANGED`, `PASSWORD_RESET`, `DEVICE_REVOKED`, `REFRESH_TOKEN_REUSE`, `TOKEN_FAMILY_COMPROMISED`, `ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_DEACTIVATED`, `ADMIN_REVOKED`, `SECURITY_POLICY`, `SUSPICIOUS_ACTIVITY`, `CREDENTIAL_VERSION_CHANGED`, `ABSOLUTE_SESSION_TIMEOUT`, `IDLE_SESSION_TIMEOUT`, `MFA_SECURITY_EVENT`, `SYSTEM_MAINTENANCE`, `OTHER` | Standardized session revocation reasons<br>USER\_LOGOUT\_ALL\_SESSIONS (logout all sessions); USER\_LOGOUT\_ALL\_DEVICES retained as historical only. |
| `IDENTITY_SESSION_EXPIRY_REASON` | `IDLE_TIMEOUT`, `ABSOLUTE_TIMEOUT`, `REFRESH_TOKEN_EXPIRED`, `SECURITY_POLICY_TIMEOUT` | Standardized reason codes used when a session transitions to `EXPIRED`, such as idle timeout or absolute session lifetime expiry. |
| `IDENTITY_PASSWORD_CHANGE_REASON` | `USER_CHANGE`, `PASSWORD_RESET`, `ADMIN_SECURITY_ACTION`, `CREDENTIAL_MIGRATION` | Standardized reason codes describing why a user's password was changed or replaced |
| `IDENTITY_INVITATION_REVOKE_REASON` | `USER_CANCELLED`, `WRONG_EMAIL`, `ROLE_CHANGED`, `TENANT_CHANGED`, `SECURITY_POLICY`, `SUPERSEDED` | Standardized reason codes describing why an outstanding user invitation was revoked or made unusable |
| `IDENTITY_MFA_FAILURE_REASON` | `INVALID_OTP`, `OTP_EXPIRED`, `MAX_ATTEMPTS_EXCEEDED`, `MAX_RESENDS_EXCEEDED`, `CHALLENGE_SUPERSEDED`, `CHALLENGE_INVALIDATED` | Standardized reason codes describing why an MFA challenge or OTP verification failed |
| `IDENTITY_DEVICE_REVOKE_REASON` | `USER_REMOVED`, `ADMIN_REVOKED`, `LOST_DEVICE`, `SUSPICIOUS_ACTIVITY`, `SECURITY_POLICY` | Standardized reason codes describing why a recognized user device was revoked |
| `IDENTITY_PASSWORD_RESET_FAILURE_REASON` | `INVALID_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_SUPERSEDED`, `MAX_ATTEMPTS_EXCEEDED`, `USER_INELIGIBLE`, `SECURITY_POLICY_BLOCKED` | Standardized reason codes describing why a password-reset request could not be completed |
| `IDENTITY_AUDIT_EVENT_TYPE` | `LOGIN_ATTEMPTED`, `LOGIN_SUCCEEDED`, `LOGIN_FAILED`, `LOGOUT`, `LOGOUT_ALL_OTHER_DEVICES`, `LOGOUT_ALL_SESSIONS`, `MFA_CHALLENGE_CREATED`, `MFA_VERIFIED`, `MFA_FAILED`, `PASSWORD_CHANGED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_COMPLETED`, `DEVICE_REGISTERED`, `DEVICE_REVOKED`, `SESSION_CREATED`, `SESSION_REVOKED`, `REFRESH_TOKEN_REUSE_DETECTED`, `USER_INVITED`, `USER_REGISTERED`, `USER_ACTIVATED`, `USER_INVITATION_SENT`, `USER_INVITATION_ACCEPTED`, `USER_INVITATION_RESENT`, `USER_INVITATION_REVOKED`, `USER_INVITATION_VALIDATED`, `USER_INVITATION_VALIDATION_FAILED`, `USER_INVITATION_EXPIRED`, `MFA_CHALLENGE_RESENT` | Defines the standardized audit events generated specifically by the Identity module |

* * *

Below are the tables explaining meaning of each constant values. It will help developers decide when to change status for each constant.

## `IDENTITY_USER_STATUS`

| Code | Description |
| --- | --- |
| `INVITED` | User has been invited to the platform but has not yet completed account activation |
| `REGISTERED` | User has created the initial password but has not yet completed required MFA verification |
| `ACTIVE` | User has successfully activated their account and is permitted to authenticate and use the platform subject to their assigned roles and permissions |
| `INACTIVE` | User account is temporarily inactive and authentication is not permitted until the account is reactivated |
| `LOCKED` | Administrative or security hold placed by an authorized administrator or security process; it does not clear with time. A temporary failed-password lockout is not this status: it is user\_credentials.locked\_until. LOCKED disqualifies a user as an Authorization anti-lockout survivor; locked\_until does not. Setting LOCKED on an existing user must take the Identity per-user gate and then security:protected-administration (3.5.2.0 §9 item 12). |
| `SUSPENDED` | User account has been explicitly suspended by an authorized administrator or security process and cannot access the platform until the suspension is removed |
| `DEACTIVATED` | User account has been intentionally deactivated and is no longer permitted to access the platform; the account is retained for historical, audit, and compliance purposes |

One important distinction to preserve in our implementation is:

| Status | Typical Cause | Can become `ACTIVE` again? |
| --- | --- | --- |
| `INVITED` | Activation not completed | Yes, after activation |
| `REGISTERED` | Password has been set but activation not completed | Yes, after activation |
| `ACTIVE` | Normal operating state | Already active |
| `INACTIVE` | Administrative/business decision | Yes |
| `LOCKED` | Authentication/security control | Yes, after unlock or lockout expiry |
| `SUSPENDED` | Administrative/security intervention | Yes, after explicit reinstatement |
| `DEACTIVATED` | User/account lifecycle termination | Potentially, but only through an explicit controlled reactivation process |

This distinction is important because `LOCKED`, for example, should **not** be treated the same as `SUSPENDED`: lockout is generally a security/authentication control, whereas suspension is an explicit account-level administrative/security action.

* * *

## `IDENTITY_INVITATION_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | Invitation has been created and sent to the user and is currently valid for starting or continuing the account activation process |
| `ACCEPTED` | Invitation has been successfully consumed as part of completing the required account activation process. `ACCEPTED` means the invitation has been successfully validated/consumed and the initial password has been created, rather than waiting until MFA succeeds. |
| `EXPIRED` | Invitation has exceeded its configured validity period and can no longer be used |
| `REVOKED` | Invitation was explicitly invalidated before acceptance by an authorized user, administrator, or security process |
| `SUPERSEDED` | Invitation was replaced by a newer invitation or activation token, making the previous invitation no longer valid |

* * *

## `IDENTITY_MFA_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | MFA challenge has been created and is awaiting successful verification by the user within the allowed validity period |
| `VERIFIED` | User successfully provided the correct MFA code and the challenge has been completed |
| `EXPIRED` | MFA challenge exceeded its configured validity period before successful verification and can no longer be used |
| `FAILED` | MFA challenge can no longer be completed because the allowed verification attempts were exhausted or another terminal verification failure occurred |
| `INVALIDATED` | MFA challenge was explicitly made unusable by the platform or a security process before it was successfully verified |
| `SUPERSEDED` | MFA challenge was replaced by a newer challenge, making the previous challenge no longer valid |

* * *

## `IDENTITY_MFA_PURPOSE`

| Code | Description |
| --- | --- |
| `ACTIVATION` | MFA challenge is generated as part of initial account activation after the invited user has successfully created their password |
| `LOGIN` | MFA challenge is generated after successful primary credential verification to complete normal user authentication |
| `PASSWORD_RESET` | MFA challenge is generated as an additional identity-verification step during the forgot-password/password-reset process |
| `SENSITIVE_OPERATION` | MFA challenge is generated to re-verify the user's identity before allowing a security-sensitive or high-risk operation. It is the purpose used by step-up MFA challenges (3.5.1.28 Request Step-Up MFA, 3.5.1.29 Verify Step-Up MFA; approved 2026-11-12; BUILT, merged into batch-2 on 2026-11-13; not deployed); no new constant is added. |

* * *

## `IDENTITY_MFA_CHANNEL`

| Code | Description |
| --- | --- |
| `EMAIL` | MFA verification code is delivered to the user's registered email address |

* * *

## `IDENTITY_DEVICE_STATUS`

| Code | Description |
| --- | --- |
| `ACTIVE` | Device is currently recognized and associated with the user and is permitted to participate in authentication/session flows subject to applicable security policies |
| `REVOKED` | Device has been explicitly revoked by the user, an authorized administrator, or a security process and can no longer be used as a recognized device for active sessions or authentication context |

* * *

## `IDENTITY_DEVICE_TYPE`

| Code | Description |
| --- | --- |
| `DESKTOP` | Device is identified as a desktop computer used to access the platform |
| `LAPTOP` | Device is identified as a portable laptop/notebook computer used to access the platform |
| `TABLET` | Device is identified as a tablet device, such as an iPad or Android tablet |
| `MOBILE` | Device is identified as a mobile phone or smartphone |
| `UNKNOWN` | Device type could not be reliably determined from the available client/device information |

* * *

## `IDENTITY_PLATFORM_TYPE`

| Code | Description |
| --- | --- |
| `WEB` | User is accessing the platform through a supported web browser using the React web application |
| `IOS` | User is accessing the platform through a native or supported mobile application running on Apple iOS/iPadOS |
| `ANDROID` | User is accessing the platform through a native or supported mobile application running on the Android operating system |

* * *

## `IDENTITY_SESSION_STATUS`

| Code | Description |
| --- | --- |
| `ACTIVE` | Session is currently valid and may be used by the authenticated user, subject to token validity, timeout, account status, and applicable security policies |
| `LOGGED_OUT` | Session was terminated because the user explicitly logged out of the current session |
| `REVOKED` | Session was forcibly terminated before its normal expiry by the user, an authorized administrator, or a security process. Example, password reset, device revoked, admin action, refresh-token reuse |
| `EXPIRED` | Session automatically became invalid because one of its configured session expiry conditions, such as idle timeout or absolute session lifetime, was reached |

* * *

## `IDENTITY_REFRESH_TOKEN_STATUS`

| Code | Description |
| --- | --- |
| `ACTIVE` | Refresh token is currently valid and may be presented to obtain a new access token and rotated refresh token, subject to session and security validation |
| `USED` | Refresh token was successfully consumed during token rotation and has been replaced by a new refresh token; it must not be used again |
| `REVOKED` | Refresh token was explicitly invalidated before its normal expiry because of logout, session/device revocation, password/security action, administrative action, or another security condition |
| `EXPIRED` | Refresh token exceeded its configured validity period without being used or revoked and can no longer be used |
| `REUSED` | A refresh token that had already been consumed (`USED`) was presented again, indicating possible token replay or compromise |

* * *

## `IDENTITY_PASSWORD_RESET_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | Password reset request has been created and is awaiting successful verification by the user within the configured validity period |
| `VERIFIED` | User has successfully completed the required verification for the password reset request, but the new password has not yet been successfully set |
| `COMPLETED` | User has successfully set a new password and the password reset process has been completed |
| `EXPIRED` | Password reset request exceeded its configured validity period before completion and can no longer be used |
| `INVALIDATED` | Password reset request was explicitly made unusable by the platform, administrator, or security process before completion |
| `SUPERSEDED` | Password reset request was replaced by a newer password reset request, making the previous request no longer valid |
| `FAILED` | Password reset request reached a terminal failure condition, such as exceeding the maximum permitted verification attempts, and can no longer continue |

* * *

## `IDENTITY_LOGIN_RESULT`

| Code | Description |
| --- | --- |
| `IN_PROGRESS` | Login attempt has started but the complete authentication flow has not yet reached a final outcome, such as when password verification succeeded but MFA verification is still pending |
| `SUCCESS` | User successfully completed all required authentication steps, including password and MFA verification, and the authenticated session was successfully established |
| `FAILED` | Login attempt reached a terminal failure condition and authentication was not completed successfully |

* * *

## `IDENTITY_LOGIN_FAILURE_REASON`

| Code | Description |
| --- | --- |
| `INVALID_CREDENTIALS` | Authentication failed because the supplied credentials were invalid |
| `UNKNOWN_IDENTIFIER` | Authentication was attempted using an identifier that does not correspond to a known user account; intended for internal logging/audit only and should not be exposed to the client |
| `ACCOUNT_INACTIVE` | Authentication was denied because the user account is currently inactive |
| `ACCOUNT_LOCKED` | Authentication was denied because the user account is temporarily locked due to authentication or security controls |
| `ACCOUNT_SUSPENDED` | Authentication was denied because the user account has been suspended by an authorized administrator or security process |
| `ACCOUNT_DEACTIVATED` | Authentication was denied because the user account has been deactivated |
| `MFA_FAILED` | Authentication failed because the MFA challenge reached a terminal unsuccessful state |
| `MFA_EXPIRED` | Authentication failed because the MFA challenge expired before successful verification |
| `MFA_MAX_ATTEMPTS_EXCEEDED` | Authentication failed because the maximum permitted number of MFA verification attempts was reached |
| `DEVICE_BLOCKED` | Authentication was denied because the device was revoked, blocked, or otherwise prohibited by the applicable device security policy |
| `RATE_LIMITED` | Authentication attempt was temporarily rejected because the configured login rate limit was exceeded |
| `SECURITY_POLICY_BLOCKED` | Authentication was denied because a platform security policy determined that the login should not be allowed |
| `AUTHENTICATION_TIMEOUT` | Authentication flow was not completed within the permitted authentication time window |

* * *

## `IDENTITY_LOCATION_SOURCE`

| Code | Description |
| --- | --- |
| `BROWSER` | Location was obtained through the browser's Geolocation API, subject to user permission |
| `IP_GEO` | Location was estimated from the client's IP address using an IP geolocation service |
| `NATIVE_GPS` | Location was obtained through the device's native location/GPS capabilities, typically from a native mobile application |
| `NONE` | No location information was available, provided, or collected for the operation |

* * *

## `IDENTITY_PUSH_PROVIDER`

| Code | Description |
| --- | --- |
| `FCM` | Push notifications are delivered using Firebase Cloud Messaging (FCM) as the configured push notification provider |

* * *

## `IDENTITY_AUTH_METHOD`

| Code | Description |
| --- | --- |
| `PASSWORD_MFA` | User authenticates using their registered identifier and password as the primary credential, followed by successful MFA verification before an authenticated session is established |

* * *

## `IDENTITY_REFRESH_REVOKE_REASON`

| Code | Description |
| --- | --- |
| `USER_LOGOUT` | Current user explicitly logged out of the session |
| `USER_LOGOUT_OTHER_DEVICE` | User logged out a specific other device/session |
| `USER_LOGOUT_ALL_OTHER_DEVICES` | User selected logout from all other devices, except the current device. |
| `USER_LOGOUT_ALL_DEVICES` | Historical. Earlier logout-all value; retained for existing rows, never written. |
| `PASSWORD_CHANGED` | Refresh token revoked because the user changed password; every session and refresh token of the user, including the current one, is revoked |
| `PASSWORD_RESET` | Refresh token revoked after successful forgot/reset-password recovery |
| `DEVICE_REVOKED` | Associated device was revoked |
| `SESSION_REVOKED` | Parent session was revoked for another security reason |
| `SESSION_EXPIRED` | Associated session reached its expiry |
| `TOKEN_ROTATED` | Token was consumed normally and replaced by the next token in the rotation chain |
| `TOKEN_REUSE_DETECTED` | Previously used refresh token was presented again |
| `TOKEN_FAMILY_COMPROMISED` | Entire token family was invalidated because compromise was suspected |
| `ACCOUNT_LOCKED` | Account security state caused active refresh capability to be revoked |
| `ACCOUNT_SUSPENDED` | User account was administratively suspended |
| `ACCOUNT_DEACTIVATED` | User account was deactivated |
| `ADMIN_REVOKED` | Authorized administrator explicitly revoked the token/session |
| `SECURITY_POLICY` | Revocation triggered by a generic platform security policy |
| `SUSPICIOUS_ACTIVITY` | Revocation triggered by risk/suspicious-activity detection |
| `CREDENTIAL_VERSION_CHANGED` | Token became invalid because it belongs to an older credential generation |
| `SYSTEM_MAINTENANCE` | Controlled system/security maintenance invalidated token state |
| `OTHER` | Controlled fallback only when no defined reason applies |
| `USER_LOGOUT_ALL_SESSIONS` | User terminated all active sessions, including the current session (3.5.1.7). |

* * *

## `IDENTITY_SESSION_REVOKE_REASON`

| Code | Description |
| --- | --- |
| `USER_LOGOUT_OTHER_DEVICE` | User terminated another specific session/device |
| `USER_LOGOUT_ALL_OTHER_DEVICES` | User terminated all other active sessions, except the current session |
| `USER_LOGOUT_ALL_DEVICES` | Historical. Earlier logout-all value; retained for existing rows, never written. |
| `PASSWORD_CHANGED` | Session revoked following password change |
| `PASSWORD_RESET` | Session revoked after password recovery/reset |
| `DEVICE_REVOKED` | Associated device was revoked |
| `REFRESH_TOKEN_REUSE` | Refresh-token replay/reuse indicated potential compromise |
| `TOKEN_FAMILY_COMPROMISED` | Session revoked because its refresh-token family was compromised |
| `ACCOUNT_LOCKED` | Account security lock caused session revocation |
| `ACCOUNT_SUSPENDED` | Account was suspended |
| `ACCOUNT_DEACTIVATED` | Account was deactivated |
| `ADMIN_REVOKED` | Administrator explicitly terminated the session |
| `SECURITY_POLICY` | Generic security policy forced termination |
| `SUSPICIOUS_ACTIVITY` | Risk/security engine triggered revocation |
| `CREDENTIAL_VERSION_CHANGED` | Session authenticated under an obsolete credential version |
| `ABSOLUTE_SESSION_TIMEOUT` | Session exceeded maximum allowed lifetime |
| `IDLE_SESSION_TIMEOUT` | Session expired due to inactivity |
| `MFA_SECURITY_EVENT` | MFA/security condition required session termination |
| `SYSTEM_MAINTENANCE` | Controlled platform security/maintenance action |
| `OTHER` | Controlled fallback |
| `USER_LOGOUT_ALL_SESSIONS` | User terminated all active sessions, including the one from which the request is made (3.5.1.7). |

* * *

## `IDENTITY_SESSION_EXPIRY_REASON`

| Code | Description |
| --- | --- |
| `IDLE_TIMEOUT` | Session expired because the user had no qualifying activity for longer than the configured idle timeout period |
| `ABSOLUTE_TIMEOUT` | Session expired because it reached the maximum permitted lifetime regardless of user activity |
| `REFRESH_TOKEN_EXPIRED` | Session expired because the refresh-token validity period ended and the session could no longer be renewed |
| `SECURITY_POLICY_TIMEOUT` | Session expired because a configured security policy imposed a shorter or specific session validity period |

* * *

* * *

## `IDENTITY_PASSWORD_CHANGE_REASON`

| Code | Description |
| --- | --- |
| `USER_CHANGE` | Password was changed voluntarily by the authenticated user through the standard change-password flow |
| `PASSWORD_RESET` | Password was replaced as part of the forgot-password/password-reset recovery flow |
| `ADMIN_SECURITY_ACTION` | Password change or credential reset was initiated or required by an authorized administrator because of a security or administrative action |
| `CREDENTIAL_MIGRATION` | Password credential was replaced or re-established as part of an approved credential migration or authentication-system migration process |

* * *

## `IDENTITY_INVITATION_REVOKE_REASON`

| Code | Description |
| --- | --- |
| `USER_CANCELLED` | Invitation was explicitly cancelled by the authorized user or administrator who manages the invitation |
| `WRONG_EMAIL` | Invitation was revoked because it was sent to an incorrect email address |
| `ROLE_CHANGED` | Invitation was revoked because the intended role or access assignment for the invited user changed |
| `TENANT_CHANGED` | Invitation was revoked because the intended tenant/bank association changed |
| `SECURITY_POLICY` | Invitation was revoked because an applicable platform security policy required it to be invalidated |
| `SUPERSEDED` | Invitation was made unusable because it was replaced by a newer invitation or activation token |

* * *

## `IDENTITY_MFA_FAILURE_REASON`

| Code | Description |
| --- | --- |
| `INVALID_OTP` | MFA verification failed because the OTP provided by the user did not match the valid OTP for the challenge |
| `OTP_EXPIRED` | MFA verification failed because the OTP/challenge exceeded its configured validity period before successful verification |
| `MAX_ATTEMPTS_EXCEEDED` | MFA challenge reached the maximum permitted number of unsuccessful OTP verification attempts and can no longer be used |
| `MAX_RESENDS_EXCEEDED` | MFA process could not issue another OTP because the maximum permitted number of resend requests was reached |
| `CHALLENGE_SUPERSEDED` | MFA challenge can no longer be used because it was replaced by a newer MFA challenge, typically after an OTP resend |
| `CHALLENGE_INVALIDATED` | MFA challenge was explicitly invalidated by the platform or a security process and can no longer be used for verification |

* * *

## `IDENTITY_DEVICE_REVOKE_REASON`

| Code | Description |
| --- | --- |
| `USER_REMOVED` | Device was explicitly removed or revoked by the user from their recognized/registered devices |
| `ADMIN_REVOKED` | Device was explicitly revoked by an authorized administrator as an administrative or security action |
| `LOST_DEVICE` | Device was revoked because it was reported or identified as lost, stolen, or no longer under the user's control |
| `SUSPICIOUS_ACTIVITY` | Device was revoked because suspicious or potentially compromised activity was detected or reported in association with the device |
| `SECURITY_POLICY` | Device was automatically or administratively revoked because an applicable platform security policy required the device to be invalidated |

* * *

## `IDENTITY_PASSWORD_RESET_FAILURE_REASON`

| Code | Description |
| --- | --- |
| `INVALID_TOKEN` | Password reset verification failed because the supplied reset token was invalid or did not match the active password reset request |
| `TOKEN_EXPIRED` | Password reset could not continue because the reset token exceeded its configured validity period |
| `TOKEN_SUPERSEDED` | Password reset could not continue because the reset token was replaced by a newer password reset request/token |
| `MAX_ATTEMPTS_EXCEEDED` | Password reset request reached the maximum permitted number of unsuccessful verification attempts and can no longer be used |
| `USER_INELIGIBLE` | Password reset could not proceed because the associated user account is not eligible for password reset based on its current lifecycle or security state |
| `SECURITY_POLICY_BLOCKED` | Password reset was prevented because an applicable platform security policy determined that the operation should not be allowed |

* * *

## `IDENTITY_AUDIT_EVENT_TYPE`

| Code | Description |
| --- | --- |
| `LOGIN_ATTEMPTED` | A user authentication attempt was initiated |
| `LOGIN_SUCCEEDED` | User successfully completed all required authentication steps and login succeeded |
| `LOGIN_FAILED` | User authentication attempt reached a terminal unsuccessful outcome |
| `LOGOUT` | User explicitly logged out of an authenticated session |
| `LOGOUT_ALL_OTHER_DEVICES` | User explicitly terminated all other active sessions/devices while keeping the current session active. |
| `LOGOUT_ALL_SESSIONS` | User explicitly terminated all active sessions/devices including the current session. |
| `MFA_CHALLENGE_CREATED` | A new MFA challenge was created for an Identity operation |
| `MFA_VERIFIED` | MFA challenge was successfully verified |
| `MFA_FAILED` | MFA challenge reached a terminal unsuccessful verification state |
| `PASSWORD_CHANGED` | User's password was successfully changed through the authenticated change-password flow |
| `PASSWORD_RESET_REQUESTED` | A password-reset request was initiated |
| `PASSWORD_RESET_COMPLETED` | User successfully completed the password-reset process and established a new password |
| `DEVICE_REGISTERED` | A new device/client installation was registered or recognized for the user |
| `DEVICE_REVOKED` | A recognized user device was revoked by the user, administrator, or security process |
| `SESSION_CREATED` | A new authenticated user session was successfully established |
| `SESSION_REVOKED` | An active user session was forcibly revoked before its normal expiry |
| `REFRESH_TOKEN_REUSE_DETECTED` | A previously consumed refresh token was presented again, indicating possible token replay or compromise |

## Invitation and activation Audit event meanings

| IDENTITY\_AUDIT\_EVENT\_TYPE | Emission boundary |
| --- | --- |
| USER\_INVITED | Invitation workflow creates/reuses an invited user; emit only for the defined accepted transition. |
| USER\_REGISTERED | Initial password is set and INVITED transitions to REGISTERED; no session or role activation implied. |
| USER\_ACTIVATED | Verified activation completes the REGISTERED to ACTIVE transition. |
| USER\_INVITATION\_SENT | Invitation notification durably queued, not provider delivery. |
| USER\_INVITATION\_ACCEPTED | Source invitation accepted exactly once. |
| USER\_INVITATION\_RESENT | Same-row invitation token rotated and replacement notification durably accepted. |
| USER\_INVITATION\_REVOKED | Authorized source invitation revoked. |
| USER\_INVITATION\_VALIDATED | Public validation accepted a currently usable invitation; does not consume token or register user. |
| USER\_INVITATION\_VALIDATION\_FAILED | Public validation refused; safe internal outcome only, never raw token or verifier. |
| USER\_INVITATION\_EXPIRED | Persisted invitation transitions to EXPIRED exactly once; request-time expiry detection alone is not another lifecycle event. |
| MFA\_CHALLENGE\_RESENT | Purpose-bound MFA resend/replacement durably accepted; cumulative family counters retained. |

Validate Invitation (3.5.1.12) uses USER\_INVITATION\_VALIDATED / USER\_INVITATION\_VALIDATION\_FAILED and a real expiry transition where applicable. USER\_REGISTERED belongs to Accept Invitation (3.5.1.13); MFA\_CHALLENGE\_RESENT belongs to resend flows. These are different events. Register producer mappings in the central Audit validator; canonical changes\[\] and actor/resource/source references apply. All accepted state transitions and event acceptance share SQL UOW. Do not expose tokens, verifiers, OTPs or full invitation URLs.

## User Management initiated deactivation

Reuse IDENTITY\_USER\_STATUS.DEACTIVATED and existing ACCOUNT\_DEACTIVATED session/refresh reasons; no new reason string. Invalidate pending MFA/password-reset/recovery/invitation contexts via their existing allowed state/reason contracts; register exact missing semantic types before code,never reuse unrelated DEVICE\_REVOKED or logout reasons. Preserve historical contexts/credentials/devices. USER\_UPDATED and USER\_DEACTIVATED producer events use category IDENTITY/source identity; safe contact changedFields/status only. No generic note or token fields.

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

3.1 Event registration. Register in 3.3.2.1 Code Constants (page 69435393): SESSION\_IP\_CHANGED — category IDENTITY; resource type IDENTITY\_RESOURCE\_TYPE.USER\_SESSION (persisted literal "USER\_SESSION", the existing session resource constant; no new resource type); resourceId = sessionId; actor = the session's user. Note: SESSION\_ACTIVITY\_RECORDED is not on that published page. It exists only as a constant in the code (src/modules/identity/domain/identity-audit-event-type.ts) and is not published by any code path. It keeps its separate meaning and is not repurposed: activity and network changes are different facts.

3.2 Canonical comparison. Both IPs are normalized before comparison (IPv6 compressed lower-case form; IPv4-mapped IPv6 such as ::ffff:203.0.113.7 compares equal to 203.0.113.7). Only a different canonical address is a change. Every change counts (no /24 or /64 grouping). No alert, step-up or forced re-login.

3.3 Observation, separate from session evaluation and activity renewal. The session evaluator (validation) and idle renewal keep their current behaviour. Network observation is a separate Identity-owned step:

3.3.1 Validated access-token request. After the access-token guard validates the session, an Identity-owned observation runs in its own short SQL transaction, before and independent of the handler's business transaction. In that transaction it conditionally updates the session's last observed IP and, when the canonical address changed, enqueues SESSION\_IP\_CHANGED in the Audit outbox; both commit together and independently of the handler, so the observation is kept even when the handler later fails or is refused. It runs on every validated request, including @PassiveSessionRead routes (/me, background polls).

3.3.2 Successful token refresh. Observation runs inside the existing refresh-rotation transaction, using the validated refresh evidence (session, user, device), and commits only when the refresh commits. Because there is no access-token principal, the refresh path supplies user, session and device to the Audit context explicitly as trusted producer context (2.3).

3.3.3 Constraints for both paths.

- The update writes only the last observed IP; it never changes last\_activity\_at or idle\_expires\_at, so /me polling and refresh still do not extend idle expiry, and activity renewal happens only where it is permitted today. Renewal stops writing last\_ip\_address, so the IP never changes without the event.

- Its WHERE clause carries the same session eligibility as validation (ACTIVE, not revoked, not past idle or absolute expiry, same user/device/credential version); it never revives or touches an expired, revoked or invalid session.

- It reuses the existing canonical lock order and the typed dependency-failure policy (an observation failure rolls back the observation UOW and follows the existing typed Identity request-dependency failure policy; on refresh it follows the refresh transaction’s existing failure handling).

- No new HTTP API.

3.4 Initialization. A session whose last observed IP is null is initialized from the first observation without emitting SESSION\_IP\_CHANGED; no transition from a known network is invented. New sessions start with their login IP.

3.5 Concurrency. The conditional UPDATE sets the new canonical IP only where the stored canonical IP differs and returns the previous value (OUTPUT). Concurrent observations of the same new IP therefore commit exactly one transition from the stored prior IP; genuine alternating transitions (A→B→A) legitimately produce two events. Geolocation (section 4) happens later at ingestion; its failure never weakens the Audit durability of the committed transition.

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

3.7 Identity tables keep their reviewed IP retention and masking.

Durability clarification: no best-effort log-and-continue bypass is introduced for required network-transition recording. On the access-token path a storage/Audit-handoff dependency failure rolls back the observation and uses the existing typed Identity dependency-unavailable response (503/1073 where the guard owns that mapping); never mislabel it401/1020. Authoritative revocation/expiry retains invalid-session handling. Refresh never commits a partial observation. Geo enrichment alone is best effort after durable handoff.

Prepare required cached protection/key-provider material before SQL security gates; no Key Vault/provider network I/O under locks. Identity uses Audit’s existing protection capability, not raw Audit secrets. Equivalent IP formatting may be canonicalized without asserting a network transition.

| Metadata key | New-event publish validation | Read projection |
| --- | --- | --- |
| previousIpMasked | Required; string1–45; existing Audit masker output | Permitted scoped event reader |
| previousIpHash | Required; ^\[A-Za-z0-9\]{1,20}:\[a-f0-9\]{64}$; max85 including colon | Same privilege/fresh-MFA as network.ipHash; sensitiveDataRevealed + mandatory AUDIT\_EVENT\_VIEWED |
| firstSeenAt | Required; valid server UTC ISO8601 string, max35; observation timestamp | Permitted scoped event reader |

References: Identity constants · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

### Identity event catalogue registration

| Constant | Value/contract | Status |
| --- | --- | --- |
| IDENTITY\_AUDIT\_EVENT\_TYPE.SESSION\_IP\_CHANGED | SESSION\_IP\_CHANGED; source identity; category IDENTITY; resource IDENTITY\_RESOURCE\_TYPE.USER\_SESSION = USER\_SESSION | Implemented locally on `feat/audit-request-context` (01a19a5, f9305c0, 8abd908, 197e11d, 34f4b3d, 5a76c4f, 100012f); local validation passed (full gate on a fresh database; real DB-IP release verified locally), as reported by the implementation session; not pushed; GitHub CI, deployment and Azure provider verification pending. |
| SESSION\_ACTIVITY\_RECORDED | Reported code-only constant; no emitting path; not repurposed | No implementation or publication promotion |

## Active Clients constants - TENANT\_INACTIVE built 2026-11-01 (slice 2); invitation purpose marker built (slice 3)

**IDENTITY\_LOGIN\_FAILURE\_REASON.TENANT\_INACTIVE: built locally 2026-11-01 in Active Clients slice 2 (migration 20261101120000\_external\_tenant\_gate; commits d54af62 and 84590bd). BANK\_FIRST\_USER invitation purpose marker: built locally in slice 3 (commit 0040c56). Not pushed, not deployed, GitHub CI not run.** Source: docs/decisions/2026-11-01-active-clients.md (Constants, A17, A20, Build log: slice 2 and slice 3); ADR-0065, ADR-0066; PO-approved 2026-11-01. No Identity error code is added (next free Identity code remains 1078); the existing 1054, 1056, 1059, 1060, 1073 and 1001 are reused. Evidence: local validation only.

| Constant | Change | Meaning |
| --- | --- | --- |
| IDENTITY\_LOGIN\_FAILURE\_REASON | adds TENANT\_INACTIVE | Internal failure reason when an external user's banks are all not ACTIVE. Never exposed (the client sees 401 / 1001) and never counts toward lockout. The CHECK CK\_login\_attempts\_failure\_reason and the vocabulary drift spec change together (see 3.6.1.10). |
| Invitation purpose marker | BANK\_FIRST\_USER (metadata only) | Carried in audit metadata of USER\_INVITED, USER\_INVITATION\_SENT and USER\_INVITATION\_RESENT for the Bank HR Head invitation; no column stores it (the column is user\_invitations.target\_tenant\_id, see 3.6.1.2). |

Behaviour pinned for the generic path: UserInvitationService keeps refusing every EXTERNAL role with 503 / 1056; only BankFirstUserInvitationService (BANK\_FIRST\_USER\_PORT, 3.5.1.I4) invites the role BANK\_HR\_HEAD at a TENANT scope on an ACTIVE tenant.

## Web Push token registration constants, approved 2026-11-19 (3.5.1.30, 3.5.1.31)

Status: approved design, NOT STARTED. No constant is removed or renamed.

### IDENTITY\_PUSH\_TOKEN\_STATUS (documents the set already in code and in the table check constraint)

| Value | Meaning |
| --- | --- |
| `ACTIVE` | Eligible for notification delivery. At most one per device and provider. |
| `INVALID` | The provider reported the token permanently invalid (sender feedback). |
| `REVOKED` | Disabled by the platform: Revoke Device cascade or 3.5.1.31 Unregister Push Token. |
| `SUPERSEDED` | Replaced by a newer token registered for the same device. |

### IDENTITY\_PUSH\_PROVIDER

Unchanged: `FCM` only. Web Push is delivered through FCM.

### IDENTITY\_PLATFORM\_TYPE

Unchanged (`WEB`, `IOS`, `ANDROID`). Registration through 3.5.1.30 accepts only a device whose platform type is `WEB`.

### IDENTITY\_AUDIT\_EVENT\_TYPE: push-token events

Only `PUSH_TOKEN_REASSIGNED` is new (2026-11-19). `PUSH_TOKEN_REGISTERED`, `PUSH_TOKEN_REFRESHED`, `PUSH_TOKEN_SUPERSEDED` and `PUSH_TOKEN_REVOKED` already exist as constants in `IDENTITY_AUDIT_EVENT_TYPE`, as does `PUSH_TOKEN_INVALIDATED`, which the invalid-token report publishes and which is unchanged. 3.5.1.30 and 3.5.1.31 publish the five events below.

| Event type | Published by | Meaning |
| --- | --- | --- |
| `PUSH_TOKEN_REGISTERED` | 3.5.1.30 | A push-token row was created, or a REVOKED, INVALID or SUPERSEDED token was reactivated. |
| `PUSH_TOKEN_REFRESHED` | 3.5.1.30 | An ACTIVE token of the same device was re-confirmed. |
| `PUSH_TOKEN_SUPERSEDED` | 3.5.1.30 | An ACTIVE token of the device was replaced by a newly registered one (one event per replaced token). |
| `PUSH_TOKEN_REASSIGNED` | 3.5.1.30 | The token was re-bound from another device, of the same user or of another user. Metadata: `previousUserDevice` (the previous `user_devices` row id) and `previousOwner` (`SAME_USER` or `OTHER_USER`). The previous holder gets no event of its own. |
| `PUSH_TOKEN_REVOKED` | 3.5.1.31 | An ACTIVE token was revoked at the user's request (one event per token). Revoke Device keeps reporting its own push-registration count. |

No audit event ever carries the token, its ciphertext or its hash (3.6.1.7 section 27).

### Error codes

Identity 1088 to 1092, listed on 3.5.1.0 (Web Push token registration amendment, 2026-11-19).
