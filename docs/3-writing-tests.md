# 3. Writing tests

Claude writes most tests for you ([4. Generating tests](4-generating-tests-with-claude.md)), but you
should be able to read, fix and write them by hand. This page shows how.

The best examples are the real auth tests: `tests/api/auth/*.spec.ts` and `tests/e2e/auth/*.spec.ts`.

---

## Where tests go

| Kind | Folder | What it tests |
|---|---|---|
| API test | `tests/api/<module>/<resource>-<action>.spec.ts` | one endpoint: success and error cases |
| E2E test | `tests/e2e/<module>/<flow>.spec.ts` | a business flow across several endpoints |

`<module>` must be one of the modules in the app profile (`auth`, `users`, `approvals`, ...).
Run `npm run generate` to see the list.

---

## A complete example

```ts
import { test, expect, random, requirement } from '../../fixtures';

const PATH = '/api/v1/users/departments';
const BRD = requirement('BRD 3.5.3.5');

test.describe('POST /api/v1/users/departments', { tag: '@users' }, () => {

  test('USERS-API-001 a new department is created as ACTIVE',
    { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: BRD },
    async ({ api }) => {
      const code = `QA_${random.string(8).toUpperCase()}`;
      const res = await api.post(PATH, {
        data: { departmentCode: code, name: `QA ${random.string(6)}` },
        headers: { 'Idempotency-Key': random.uuid() },
      });
      await expect(res).toHaveStatus(201);
      const { data } = await res.json();
      expect(data.departmentCode).toBe(code);
      expect(data.status).toBe('ACTIVE');
    });

  test('USERS-API-002 a missing name is a validation error (400 / 0001)',
    { tag: ['@negative', '@regression'], annotation: BRD },
    async ({ api }) => {
      const res = await api.post(PATH, {
        data: { departmentCode: 'QA_X1' },
        headers: { 'Idempotency-Key': random.uuid() },
      });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });
});
```

Line by line:

- **Import from `../../fixtures`**, never from `@playwright/test`. That file gives you the helpers below.
- **`test.describe('METHOD /path', ...)`**: one per endpoint. The coverage report reads this title.
- **Title starts with a unique ID**: `<MODULE>-API-001`, `<MODULE>-E2E-001`. IDs are never reused.
- **Tags**: one type tag (`@positive`, `@negative` or `@e2e`) plus the ones that fit (table below).
- **`annotation: requirement('BRD 3.5.3.5')`**: which BRD section the test checks.
- **`api.post(...)`**: no URL, no token, no `Origin`: the helper adds them.
- **Errors**: check the status **and** the API's code (`toHaveAppCode`), and `toNotLeak()`.

---

## The helpers (fixtures)

You get them as parameters of the test function: `async ({ api, user, otp, auth }) => { ... }`.

| Helper | What it is | Example |
|---|---|---|
| `api` | sends requests as the test's role | `await api.get('/api/v1/users')` |
| `user` | the role's test user | `user.username`, `user.password`, `user.email`, `user.deviceId` |
| `as` | the same as `api`, but logged in as another role | `await as('super-admin').get(...)` |
| `mail` | a new address in the test mailbox, and reading a link from a mail sent there | `mail.address()`, `mail.read(() => api.post(...), { to, pattern })` |
| `otp` | reads the OTP email a request causes | `const { response, code } = await otp.read(() => api.post(...))` |
| `auth` | runs the full login / step-up as a test | `await auth.login()`, `await auth.stepUp()` |

If the role has no username/password in `.env`, a test that uses `user` is skipped automatically.

### Request options

```ts
await api.patch('/api/v1/users/{userId}', {
  pathParams: { userId: id },          // fills {userId}
  params: { includeInactive: true },   // query string
  data: { firstName: 'QA' },           // JSON body (a string is sent as-is, e.g. broken JSON)
  headers: { 'If-Match': etag },       // extra headers
  omitHeaders: ['Origin'],             // drop a default header (for negative tests)
  auth: 'none',                        // see below
});
```

| `auth` value | Sends | Use it for |
|---|---|---|
| *(not set)* = `'auto'` | the role's session (+ recent MFA for sensitive endpoints) | almost every test |
| `'none'` | no token | "without a token is refused" tests, login/public endpoints |
| `'invalid'` | a random wrong token | "a bad token is refused" tests |
| `{ token: '...' }` | that exact token | e.g. an expired token from `requireEnv('EXPIRED_SESSION_TOKEN')` |

`retry: false` turns off the automatic re-login / step-up retry for one request.

### Checks (matchers)

| Check | Meaning |
|---|---|
| `await expect(res).toHaveStatus(201)` | HTTP status (or a list: `([400, 409])`) |
| `await expect(res).toHaveAppCode('0001')` | the API's own error code (field `appCode`) |
| `await expect(res).toNotLeak([user.password])` | no stack trace or exception text, and none of the given secrets, in the answer |
| `await expect(res).toRespondWithin(2000)` | answered within 2000 ms |

When a check fails, the message shows the request and the answer (with secrets masked).

### Small tools

| Tool | Example |
|---|---|
| `random` | `random.string(8)`, `random.digits(6)`, `random.int(1, 99)`, `random.uuid()`, `random.email('qa')` |
| `requireEnv` | `const { LOCKOUT_USERNAME } = requireEnv('LOCKOUT_USERNAME')`: returns the values, or skips the test if one is missing |
| `requirement` | `requirement('BRD 2.8.2', 'BRD 3.5.1.2')`: adds the BRD references to the report |

---

## Tags

| Tag | When |
|---|---|
| `@positive` / `@negative` / `@e2e` | exactly one: the type of test |
| `@regression` | normal tests (almost all) |
| `@smoke` | the main success of important endpoints: a quick health check |
| `@security` | auth, token, leak and access checks |
| `@destructive` | the test creates, changes or deletes data. **Never runs when `ENV=prod`.** |
| `@slow` | long waits (e.g. 11 minutes for an OTP to expire). Left out of normal runs. |
| `@scheduled` | also part of the scheduled (nightly) run |

---

## Running as another role

```ts
test.describe('GET /api/v1/users/me/team', { tag: '@users' }, () => {
  test.use({ role: 'sales-manager' });   // every test in this block runs as Sales Manager
  ...
});
```

Pick the role the BRD says does the action. Use `user.username` / `user.password` in tests, never
variable names from `.env`.

---

## Requests that send an OTP email

Any request that makes the API send an OTP (login, resend OTP, step-up challenge) must go through
`otp.read`, **even if the test doesn't use the code**:

```ts
const { response, code } = await otp.read(() =>
  api.post('/api/v1/identity/login', { auth: 'none', data: { identifier: user.username, password: user.password, clientDeviceId: user.deviceId } }),
);
```

Otherwise the email may arrive late and be taken as the code for the next test.

---

## E2E flows

One test per flow, one `test.step` per business step, and clean up what you created:

```ts
test('USERS-E2E-001 a department can be created, renamed and deactivated',
  { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.30') },
  async ({ api }) => {
    let id = '';
    await test.step('create', async () => { /* POST, save id */ });
    try {
      await test.step('rename', async () => { /* PATCH with If-Match */ });
      await test.step('deactivate', async () => { /* POST .../deactivate */ });
    } finally {
      // clean up if a step failed before deactivation
    }
  });
```

Templates for both kinds are in `templates/api.spec.ts.tmpl` and `templates/e2e.spec.ts.tmpl`.

---

## Test data rules

- Create the data the test needs **inside the test**. Do not rely on data you did not create.
- Mark it: names start with `QA `, codes with `QA_`. Respect the field's length and pattern.
- Use `random.*` so parallel tests never collide.
- Tests run **in parallel**: no test may depend on another test or on the order.
- Emails: `random.email()` (an `example.test` address), never a real person.
- **Need a second user, an approver, an active member? Create one; do not skip.** The helpers are in
  `config/apps/<profile>/test-users.ts`. The user gets an address in the test mailbox
  (`<mailbox>+<number>@...`), and the helper opens the invitation link from the mail:

```ts
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';

test('...', async ({ api, mail }) => {
  const colleague = await newSalesUser(api, mail);   // invited, activated, ready to use
  // ... use colleague.userId ...
  await deactivateUser(api, colleague.userId);
});
```

- Clean up in `afterAll` with `as('<role>')` when a flow has several steps: it also runs after a failed step.

---

## Skipping and marking problems

Skip only for something the API cannot create.

```ts
test.skip(true, 'needs a partner system that dev does not have');          // first line of the test
test.fixme(true, 'conflict: BRD 2.8.30 says 409 / 3014; spec says 400 / 0001'); // BRD and spec disagree
```

- **BRD and spec disagree?** Write the test the way the **BRD** says, mark it `test.fixme` with
  `conflict:`, and tell the team. Don't pick a side yourself.
- **Never weaken a check to make a test pass.** A failing test is information.

---

## Check before you commit

```bash
npm run verify
```

It finds: missing or duplicate IDs, a missing type tag, wrong folders, unknown roles, imports from
`@playwright/test`, `process.env` in tests, hard-coded tokens, and endpoints that are not in the spec.
