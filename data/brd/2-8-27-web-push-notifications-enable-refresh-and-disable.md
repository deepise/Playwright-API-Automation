---
pageId: "150503449"
title: "2.8.27. Web Push Notifications: Enable, Refresh and Disable"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:32:35.113Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/150503449/2.8.27.+Web+Push+Notifications+Enable+Refresh+and+Disable"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth","notifications"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.27. Web Push Notifications: Enable, Refresh and Disable

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). Both routes (3.5.1.30 and 3.5.1.31) are built in `DevicesController`; decision record docs/decisions/2026-11-19-web-push-registration.md. For exact fields use Swagger. If this page and the API disagree, the API is right. This page is not deployment evidence: check each environment (a deployed environment also needs its push delivery setting and Firebase credentials, see Notes).

## When this flow applies

A signed-in user enables browser push notifications, the browser's push token changes, or the user turns push off or signs out and wants this browser to stop receiving pushes. Only the web app is in scope; there are no mobile apps. A session whose device is not a web device is refused (`403 / 1088`).

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `POST /api/v1/identity/devices/current/push-token` (3.5.1.30) | Bearer | Body `{token}`: the browser's FCM token, 1-4096 characters, no whitespace; any other property is `400 / 0001`. `201` the first time, `200` when refreshed, reactivated or re-bound. Returns `{pushTokenId, status, registeredAt, lastRefreshedAt}`. The token is never returned. Idempotent: no `Idempotency-Key` is needed. Limits 20 per user and 60 per IP per minute. |
| `DELETE /api/v1/identity/devices/current/push-token` (3.5.1.31) | Bearer | No body (a body property is `400 / 0001`). Revokes the device's active tokens. `200 {revoked: true, revokedCount}`, also when there was nothing to revoke (`revokedCount` 0). Limits 10 per user and 30 per IP per minute. |
| `GET` and `PUT /api/v1/notifications/preferences` (3.5.9.7, 3.5.9.8) | Bearer | Per notification type, PUSH on or off. Existing, see 2.8.19. |
| `GET /api/v1/notifications/unread-count` and the inbox routes (3.5.9.1 to 3.5.9.6) | Bearer | Existing, see 2.8.19. Used when a push arrives. |

The device is always the one of the session: never send a device id. Neither push API needs a permission, step-up, `Idempotency-Key`, `If-Match` or the `Origin` header. Neither takes `credentials: 'include'` (they do not touch the cookie). The 429 and 503 answers carry `Cache-Control: no-store`; 429 also sends `Retry-After`.

## Frontend configuration (not an API)

Each environment (Dev, QA, UAT, Prod) has its own Firebase project. The frontend's per-environment build configuration holds that project's Firebase web configuration and its VAPID public key. They are public values. The backend does not serve them.

## Order of calls

1. **Enable.** After login and the post-login bootstrap (2.8.3), when the user chooses to enable notifications, call `Notification.requestPermission()` from a user action. If the result is not `granted`, stop and show the toggle as unavailable; call nothing.

2. Register the service worker (`firebase-messaging-sw.js`) and call `getToken()` with the VAPID key.

3. `POST /identity/devices/current/push-token` with the token. Keep the token in memory or local storage only to compare it later; never log it.

4. **Refresh.** On every app start after login, and on any token change, call `getToken()`; when it differs from the last registered token, call the register API again. Registering a new token supersedes the old one on the backend (a device keeps one active token). Registering the same token again is safe: it just refreshes it.

5. **Disable.** When the user turns push off, call `DELETE /identity/devices/current/push-token`, then optionally `deleteToken()` on the browser.

6. **Logout.** Logging out does not revoke the token (backend decision, 2026-11-19). If the user should stop receiving pushes on this browser, call the DELETE above *before* `POST /identity/logout`, because the access token is invalid afterwards. Logout all, logout others, Revoke Session and session expiry do not revoke tokens either; only Revoke Device does (2.8.16).

7. **A push arrives.** In the foreground, refresh the unread badge (`GET /notifications/unread-count`) and the inbox list. In the background the service worker shows the notification. The push carries the title, body and a small string `data` payload built by Notifications; this page does not define its keys, so agree on them with the backend before wiring the click action to an inbox item.

## Handling responses

| API | Response | What to do |
| --- | --- | --- |
| register | `201` or `200` | Remember the token as registered. Nothing to show. |
| register | `400 / 0001` | The token is missing, empty, over 4096 characters or contains whitespace, or another property was sent. Do not retry with the same value; fetch a new token. |
| register | `403 / 1088` | This device is not a web device. Do not retry; hide the push setting. |
| register / unregister | `404 / 1069` | The session's device is unknown or no longer active (for example it was revoked). Treat the session as ended and go to login. |
| register | `429 / 1089` | Wait the number of seconds in `Retry-After`, then retry once. Do not loop. |
| register | `503 / 1090` | Nothing was changed. Retry later; the refresh step on the next app start tries again. |
| unregister | `200` | Mark push as off. `revokedCount: 0` is also success. |
| unregister | `400 / 0001` | A body was sent. Send none. |
| unregister | `429 / 1091` | Wait `Retry-After`, then retry once. |
| unregister | `503 / 1092` | Nothing was changed. Retry later. If the user is logging out, do not block the logout on it. |
| both | `401 / 1020` | The access token expired: refresh it (2.8.4) and repeat once. |
| both | `403 / 1043` | The session must change its password first (2.8.1). |
| both | `403 / 4002` | A bank user whose bank is not active. Stop calling the API and show the disabled screen (see the 2.8 common rules). |

## Notes

- Whether a user receives a given notification as a push also depends on the notification type's channels, the user's preference (2.8.19) and the platform setting that switches PUSH delivery on for the environment. Registering works whether or not that setting is on, so a successful register does not prove that pushes will arrive.

- A device that is revoked (Revoke Device, 3.5.1.23) stops receiving pushes at once; its token is revoked in the same transaction.

- The same browser used by two users: the token is re-bound to whoever registers it last. The previous user is not notified on that browser after that.

- If the push provider reports a token as invalid, the backend marks it invalid and stops sending to it. The next register call with a fresh token (or the same one, if it works again) makes it active.
