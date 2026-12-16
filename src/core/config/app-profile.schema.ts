/**
 * Generic app-profile contract. Every app under test supplies one profile at
 * config/apps/<APP_PROFILE>/app.profile.ts. The core framework reads ONLY this
 * shape: it never names a domain (banking, insurance, ...) itself.
 */
import { z } from 'zod';
import type { LoginFlow, StepUpFlow } from '../auth/flows';

/** "METHOD /path"; "*" and "{name}" in the path match any value, "*" as method matches any method. */
const endpointPattern = z
  .string()
  .regex(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|\*) \/\S*$/, 'must look like "METHOD /path" (wildcards: * or {name} in path, * as method)');

const fn = <T>(what: string) => z.custom<T>((v) => typeof v === 'function', `must be a function (${what}, see src/core/auth/flows.ts)`);

const moduleSchema = z.object({
  /** Folder name under tests/api/ and tests/e2e/. kebab-case. */
  key: z.string().regex(/^[a-z][a-z0-9-]*$/),
  title: z.string().min(1),
  description: z.string().optional(),
  /** How to cut this module's slice out of the OpenAPI spec. Any match includes the operation. */
  swagger: z
    .object({
      tags: z.array(z.string()).default([]),
      pathPrefixes: z.array(z.string().regex(/^\//)).default([]),
    })
    .refine((s) => s.tags.length + s.pathPrefixes.length > 0, 'give at least one tag or path prefix'),
  /** How to map Confluence BRD pages to this module. Any match maps the page. */
  brd: z
    .object({
      pageIds: z.array(z.string().regex(/^\d+$/)).default([]),
      /** Case-insensitive regex sources matched against page title and ancestor titles. */
      titlePatterns: z.array(z.string()).default([]),
      /** Pages (this page only, not its children) that must NOT map here even if a title pattern matches. */
      excludePageIds: z.array(z.string().regex(/^\d+$/)).default([]),
    })
    .default({}),
});

const tokenHeader = z.object({ name: z.string().default('Authorization'), format: z.string().default('Bearer {{token}}') });

/**
 * Tokens come from the app's own login / step-up FLOWS (TypeScript functions, usually in
 * config/apps/<profile>/auth.flows.ts). The session manager runs them per role when a token is
 * missing or expired; the auth specs run them as tests. Expiry: what the flow returns
 * (expiresAt > expiresInSeconds) > JWT "exp" > ttl fallback.
 */
const authSchema = z.object({
  /** Module whose specs test authentication (tests/api/<module>, tests/e2e/<module>): run as the "auth" project. */
  module: z.string().regex(/^[a-z][a-z0-9-]*$/).default('auth'),
  /** Header used to send the session token. {{token}} is replaced with the token value. */
  tokenHeader: tokenHeader.default({}),
  session: z.object({
    flow: fn<LoginFlow>('the login flow'),
    /** Used only when the flow returns no expiry and the token isn't a JWT. */
    ttlMinutes: z.number().int().positive().default(1440),
    /**
     * The answer that means "this session is no longer valid": the client then logs in again and
     * retries once. Narrow it (e.g. 401 + the invalid-session code) so a test that EXPECTS some
     * other 401 while logged in does not trigger a needless login.
     */
    expiredWhen: z.object({ status: z.number().int(), bodyContains: z.string().optional() }).default({ status: 401 }),
  }),
  /**
   * Proof of recent authentication for sensitive endpoints. Its flow runs with the role's session.
   *  mode "token":       the flow returns a separate short-lived token, sent instead of (or with)
   *                      the session token.
   *  mode "session-mfa": the flow (step-up MFA) re-confirms the SAME session; no token is issued.
   *                      Sensitive calls then send the session token. Freshness = what the flow
   *                      returns, capped at maxAgeMinutes and at the session's own expiry.
   */
  freshToken: z
    .object({
      mode: z.enum(['token', 'session-mfa']).default('token'),
      flow: fn<StepUpFlow>('the step-up / fresh-token flow'),
      /** Hard cap on freshness, whatever the API says. */
      maxAgeMinutes: z.number().int().positive().default(15),
      /** session-mfa: the login MFA itself counts as fresh (no step-up needed right after login). */
      loginCountsAsFresh: z.boolean().default(false),
      /**
       * A response that means "not fresh enough" (e.g. 403 whose body contains "2009"): the fresh
       * token/MFA is dropped, re-obtained and the request retried once (unless retry: false).
       */
      staleWhen: z.object({ status: z.number().int(), bodyContains: z.string().optional() }).optional(),
      /** mode "token": header for the fresh token. Default: same header as the session token, replacing it. */
      header: tokenHeader.optional(),
      /** mode "token": also send the session token (in tokenHeader) alongside the fresh one. Needs a different header. */
      alsoSendSession: z.boolean().default(false),
    })
    .optional(),
  /**
   * Requests that email an OTP (login, resend, step-up challenge). A successful one that no
   * otp.read() is waiting for leaves a mail behind; the next OTP flow then sets it aside first.
   */
  otpTriggers: z.array(endpointPattern).default([]),
});

/**
 * A user role of the app under test. Each role logs in with its own test user, whose
 * credentials come from env: <envPrefix>_USERNAME, <envPrefix>_PASSWORD and optionally
 * <envPrefix>_EMAIL (the address its OTP mail is sent to; filters a shared mailbox).
 * Each role gets its own cached session and fresh token.
 */
const roleSchema = z
  .object({
    /** Used in specs: test.use({ role: '<key>' }). kebab-case. */
    key: z.string().regex(/^[a-z][a-z0-9-]*$/, 'must be kebab-case'),
    title: z.string().min(1),
    /** Env var prefix. Default: the key in UPPER_SNAKE_CASE (sales-head -> SALES_HEAD). */
    envPrefix: z.string().regex(/^[A-Z][A-Z0-9_]*$/, 'must be UPPER_SNAKE_CASE').optional(),
    description: z.string().optional(),
  })
  .transform((r) => ({ ...r, envPrefix: r.envPrefix ?? r.key.toUpperCase().replace(/-/g, '_') }));

const rolesSchema = z
  .object({
    /** Role used by specs that do not set test.use({ role }). */
    default: z.string(),
    list: z.array(roleSchema).min(1),
  })
  .superRefine((r, ctx) => {
    const keys = r.list.map((x) => x.key);
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
    if (dupes.length) ctx.addIssue({ code: 'custom', path: ['list'], message: `duplicate role keys: ${[...new Set(dupes)].join(', ')}` });
    const prefixes = r.list.map((x) => x.envPrefix);
    const dupPrefixes = prefixes.filter((k, i) => prefixes.indexOf(k) !== i);
    if (dupPrefixes.length) ctx.addIssue({ code: 'custom', path: ['list'], message: `duplicate envPrefix: ${[...new Set(dupPrefixes)].join(', ')}` });
    if (!keys.includes(r.default)) ctx.addIssue({ code: 'custom', path: ['default'], message: `"${r.default}" is not in roles.list (${keys.join(', ')})` });
  });

export const appProfileSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(''),
  modules: z.array(moduleSchema).min(1),
  /** User roles. An app without roles declares a single one (e.g. key "user"). */
  roles: rolesSchema,
  auth: authSchema,
  /**
   * Headers sent on EVERY request ({{env.NAME}} allowed, e.g. { Origin: '{{env.API_ORIGIN}}' }).
   * A request's own headers override them; its omitHeaders removes them.
   */
  defaultHeaders: z.record(z.string()).default({}),
  /** Top-level field of error responses holding the app's own error code (expect(res).toHaveAppCode()). */
  errorCodeField: z.string().default('appCode'),
  /** How the BRD page tree is walked by fetch:brd. */
  brdTree: z
    .object({
      /** Case-insensitive regex sources; a matching page AND its subtree are skipped (recorded as skipped). */
      excludeTitlePatterns: z.array(z.string()).default([]),
      /** Root = depth 0. Pages deeper than this are not fetched. */
      maxDepth: z.number().int().min(0).default(10),
    })
    .default({}),
  /** Endpoints that need the fresh token / recent MFA (api auth 'auto' then uses it). */
  sensitiveEndpoints: z.array(endpointPattern).default([]),
  /**
   * How the spec marks endpoints that need the fresh token: a response with this status whose
   * documented error codes include `code` (e.g. 403 + "2009"). npm run modules:apply then fills
   * sensitiveEndpoints from the spec. Omit to maintain sensitiveEndpoints by hand.
   */
  sensitiveEndpointsFromSpec: z.object({ status: z.number().int().min(400).max(599), code: z.string().min(1) }).optional(),
  /** Domain wording handed to the generation prompts (glossary, business invariants). Path relative to the profile folder. */
  domainNotesFile: z.string().optional(),
  /** Domain test-data rules (overrides/extends templates/test-data-template.json). Path relative to the profile folder. */
  testDataRulesFile: z.string().optional(),
});

export type AppProfileInput = z.input<typeof appProfileSchema>;
export type AppProfile = z.output<typeof appProfileSchema>;
export type ModuleDef = AppProfile['modules'][number];
export type RoleDef = AppProfile['roles']['list'][number];

/** Identity helper so profiles get type-checking + autocomplete. */
export const defineAppProfile = (p: AppProfileInput): AppProfileInput => p;
