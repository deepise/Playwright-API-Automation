/**
 * Environment loader. Generic: knows nothing about the app under test.
 *
 * Variables are validated in groups, so each command checks only what it needs:
 *   fetch:swagger -> swaggerEnv()      fetch:brd -> confluenceEnv()
 *   test run      -> runtimeEnv() + authEnv() + otpEnv()
 * A missing or invalid variable fails fast with a message that names the variable,
 * never its value.
 */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z, type ZodRawShape } from 'zod';

export const ROOT_DIR = path.resolve(__dirname, '..');

// .env is optional: in CI everything comes from real environment variables.
loadDotenv({ path: path.join(ROOT_DIR, '.env') });

const nonEmpty = z.string().trim().min(1, 'is required');
const url = nonEmpty.url('must be a valid URL').transform((u) => u.replace(/\/+$/, ''));
const appProfileKey = nonEmpty.regex(/^[a-z0-9-]+$/, 'must be a folder name under config/apps');
const int = (def: number) => z.coerce.number().int().positive().default(def);
const bool = (def: boolean) =>
  z
    .enum(['true', 'false', '1', '0'])
    .default(def ? 'true' : 'false')
    .transform((v) => v === 'true' || v === '1');

function parseGroup<S extends ZodRawShape>(group: string, shape: S): z.infer<z.ZodObject<S>> {
  const raw: Record<string, string | undefined> = {};
  for (const key of Object.keys(shape)) {
    const v = process.env[key];
    raw[key] = v === '' ? undefined : v;
  }
  const result = z.object(shape).safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message === 'Required' ? 'is required' : i.message}`)
      .join('\n');
    throw new Error(
      `Environment group "${group}" is not configured:\n${problems}\n` +
        `Set these in .env (local; see .env.example) or as CI secrets.`,
    );
  }
  return result.data;
}

const memo = new Map<string, unknown>();
function cached<T>(key: string, fn: () => T): () => T {
  return () => {
    if (!memo.has(key)) memo.set(key, fn());
    return memo.get(key) as T;
  };
}

/** Always needed when the framework runs. */
export const runtimeEnv = cached('runtime', () =>
  parseGroup('runtime', {
    ENV: z.enum(['dev', 'stage', 'prod']).default('dev'),
    APP_PROFILE: appProfileKey,
    BASE_API_URL: url,
  }),
);

/** Only the profile key, so the app profile can be validated before the rest of the runtime env is set. */
export const profileEnv = cached('profile', () => parseGroup('profile', { APP_PROFILE: appProfileKey }));

export const swaggerEnv = cached('swagger', () =>
  parseGroup('swagger', {
    SWAGGER_URL: url,
    SWAGGER_AUTH_HEADER: z
      .string()
      .regex(/^[\w-]+:\s*.+$/, 'must look like "Header-Name: value"')
      .optional(),
  }),
);

export const confluenceEnv = cached('confluence', () => {
  const e = parseGroup('confluence', {
    CONFLUENCE_BASE_URL: url,
    CONFLUENCE_PARENT_PAGE_ID: nonEmpty.regex(/^\d+(\s*,\s*\d+)*$/, 'must be one or more numeric page IDs, comma-separated'),
    CONFLUENCE_EMAIL: z.string().email().optional(),
    CONFLUENCE_API_TOKEN: z.string().optional(),
    CONFLUENCE_AUTH_TOKEN: z.string().optional(),
  });
  const basic = e.CONFLUENCE_EMAIL && e.CONFLUENCE_API_TOKEN;
  if (!basic && !e.CONFLUENCE_AUTH_TOKEN) {
    throw new Error(
      'Environment group "confluence" is not configured:\n' +
        '  - set CONFLUENCE_EMAIL + CONFLUENCE_API_TOKEN (Cloud) or CONFLUENCE_AUTH_TOKEN (Data Center PAT)',
    );
  }
  return {
    baseUrl: e.CONFLUENCE_BASE_URL,
    rootPageIds: [...new Set(e.CONFLUENCE_PARENT_PAGE_ID.split(',').map((s) => s.trim()))],
    authHeader: basic
      ? `Basic ${Buffer.from(`${e.CONFLUENCE_EMAIL}:${e.CONFLUENCE_API_TOKEN}`).toString('base64')}`
      : `Bearer ${e.CONFLUENCE_AUTH_TOKEN}`,
  };
});

/**
 * Jira: raise issues for failed tests automatically (triage reporter, `npm run jira:raise`).
 * JIRA_AUTO_RAISE=off (default) | suggest (list the bugs to verify, with the command that raises
 * them; creates nothing) | dry-run (print what would be raised) | on (raise them).
 * Site and credentials fall back to the Confluence ones (same Atlassian site and API token).
 */
export const jiraEnv = cached('jira', () => {
  const e = parseGroup('jira', {
    JIRA_AUTO_RAISE: z.enum(['off', 'suggest', 'dry-run', 'on']).default('off'),
    JIRA_BASE_URL: url.optional(),
    JIRA_EMAIL: z.string().email().optional(),
    JIRA_API_TOKEN: z.string().optional(),
    JIRA_AUTH_TOKEN: z.string().optional(),
    JIRA_PROJECT_KEY: z.string().trim().regex(/^[A-Z][A-Z0-9_]+$/, 'must be a Jira project key, e.g. QA').optional(),
    JIRA_ISSUE_TYPE: z.string().trim().default('Bug'),
    /** Which triage results become issues: likely-bug, needs-review, conflict. */
    JIRA_RAISE: z.string().trim().default('likely-bug,needs-review,conflict'),
    JIRA_LABELS: z.string().trim().default('api-test-auto'),
    JIRA_MAX_ISSUES_PER_RUN: int(10),
    /** An open issue already exists for the same failure: add a "seen again" comment (else just report its key). */
    JIRA_COMMENT_ON_REPEAT: bool(false),
  });
  const confluenceSite = process.env.CONFLUENCE_BASE_URL?.trim().replace(/\/wiki\/?$/, '').replace(/\/+$/, '');
  // A pasted board / issue / project link works too: on Atlassian Cloud only the site root counts.
  const siteRoot = (u?: string) => {
    if (!u) return undefined;
    try {
      const p = new URL(u);
      return p.hostname.endsWith('.atlassian.net') ? p.origin : u.replace(/[?#].*$/, '').replace(/\/+$/, '');
    } catch {
      return u;
    }
  };
  const baseUrl = siteRoot(e.JIRA_BASE_URL ?? (confluenceSite || undefined));
  const email = e.JIRA_EMAIL ?? (process.env.CONFLUENCE_EMAIL?.trim() || undefined);
  const apiToken = e.JIRA_API_TOKEN ?? (process.env.CONFLUENCE_API_TOKEN?.trim() || undefined);
  const raise = e.JIRA_RAISE.split(',').map((s) => s.trim()).filter(Boolean);
  const bad = raise.filter((r) => !['likely-bug', 'needs-review', 'conflict'].includes(r));
  const missing = [
    !baseUrl && 'JIRA_BASE_URL (or CONFLUENCE_BASE_URL)',
    !e.JIRA_PROJECT_KEY && 'JIRA_PROJECT_KEY',
    !(email && apiToken) && !e.JIRA_AUTH_TOKEN && 'JIRA_EMAIL + JIRA_API_TOKEN (or the CONFLUENCE_ ones), or JIRA_AUTH_TOKEN',
    bad.length && `JIRA_RAISE: unknown value(s) ${bad.join(', ')} (use likely-bug, needs-review, conflict)`,
  ].filter(Boolean) as string[];
  return {
    mode: e.JIRA_AUTO_RAISE,
    /** Problems that stop raising; [] = ready. Names variables, never values. */
    missing,
    baseUrl: baseUrl ?? '',
    projectKey: e.JIRA_PROJECT_KEY ?? '',
    issueType: e.JIRA_ISSUE_TYPE,
    raise,
    labels: e.JIRA_LABELS.split(',').map((s) => s.trim().replace(/\s+/g, '-')).filter(Boolean),
    maxPerRun: e.JIRA_MAX_ISSUES_PER_RUN,
    commentOnRepeat: e.JIRA_COMMENT_ON_REPEAT,
    authHeader: email && apiToken
      ? `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`
      : e.JIRA_AUTH_TOKEN ? `Bearer ${e.JIRA_AUTH_TOKEN}` : '',
  };
});

/**
 * Mail summary after a test run (which Jira issues were raised, per module).
 * MAIL_NOTIFY=off (default) | raised (only when Jira issues were raised or are still open) |
 * failures (any failed test) | always. Defaults: to and FROM the Confluence e-mail, via Microsoft 365
 * SMTP (smtp.office365.com:587, SMTP_PASSWORD) or Microsoft Graph when MAIL_GRAPH_* is set. A
 * sender equal to IMAP_USER uses the OTP mailbox's provider and IMAP_PASSWORD.
 */
export const mailEnv = cached('mail', () => {
  const e = parseGroup('mail', {
    // "on" is accepted as "raised" (the natural guess).
    MAIL_NOTIFY: z
      .enum(['off', 'on', 'raised', 'failures', 'always'], { message: 'must be off, raised (or on), failures or always' })
      .default('off')
      .transform((v) => (v === 'on' ? 'raised' : v)),
    MAIL_TO: z.string().trim().optional(),
    MAIL_FROM: z.string().trim().optional(),
    MAIL_TRANSPORT: z.enum(['auto', 'smtp', 'graph'], { message: 'must be auto, smtp or graph' }).default('auto'),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_SECURE: z.enum(['true', 'false', '1', '0']).optional().transform((v) => (v === undefined ? undefined : v === 'true' || v === '1' ? 'true' : 'false')),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_GRAPH_TENANT_ID: z.string().trim().optional(),
    MAIL_GRAPH_CLIENT_ID: z.string().trim().optional(),
    MAIL_GRAPH_CLIENT_SECRET: z.string().optional(),
  });
  const env = process.env;
  const imapUser = env.IMAP_USER?.trim() || undefined;
  // Sender: MAIL_FROM, else the Confluence account's e-mail, else the OTP mailbox.
  const from = e.MAIL_FROM || env.CONFLUENCE_EMAIL?.trim() || imapUser || '';
  const viaImapAccount = !!from && !!imapUser && from.toLowerCase() === imapUser.toLowerCase();

  const graph = { tenantId: e.MAIL_GRAPH_TENANT_ID ?? '', clientId: e.MAIL_GRAPH_CLIENT_ID ?? '', clientSecret: e.MAIL_GRAPH_CLIENT_SECRET ?? '' };
  const graphSet = !!(graph.tenantId || graph.clientId || graph.clientSecret);
  const transport: 'smtp' | 'graph' = e.MAIL_TRANSPORT === 'auto' ? (graphSet ? 'graph' : 'smtp') : e.MAIL_TRANSPORT;

  // SMTP defaults. The OTP mailbox itself: its provider's SMTP (imap.x -> smtp.x, 465 TLS) and its
  // login. Any other sender (the Confluence account): Microsoft 365, smtp.office365.com:587 STARTTLS,
  // logging in as the sender with SMTP_PASSWORD.
  const imapHost = env.IMAP_HOST?.trim();
  const host = e.SMTP_HOST ?? (viaImapAccount ? (imapHost && /^imap\./i.test(imapHost) ? imapHost.replace(/^imap\./i, 'smtp.') : undefined) : 'smtp.office365.com');
  const port = e.SMTP_PORT ?? (e.SMTP_SECURE === 'true' || (e.SMTP_SECURE === undefined && viaImapAccount) ? 465 : 587);
  const secure = e.SMTP_SECURE !== undefined ? e.SMTP_SECURE === 'true' : port === 465;
  const user = e.SMTP_USER ?? (from || undefined);
  const password = e.SMTP_PASSWORD ?? (viaImapAccount ? env.IMAP_PASSWORD || undefined : undefined);

  const to = (e.MAIL_TO ?? env.CONFLUENCE_EMAIL ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const badTo = to.filter((a) => !z.string().email().safeParse(a).success);
  const missing = [
    !to.length && 'MAIL_TO (or CONFLUENCE_EMAIL)',
    badTo.length && `MAIL_TO: not an e-mail address: ${badTo.length} entr${badTo.length === 1 ? 'y' : 'ies'}`,
    !from && 'MAIL_FROM (or CONFLUENCE_EMAIL)',
    ...(transport === 'graph'
      ? [!graph.tenantId && 'MAIL_GRAPH_TENANT_ID', !graph.clientId && 'MAIL_GRAPH_CLIENT_ID', !graph.clientSecret && 'MAIL_GRAPH_CLIENT_SECRET']
      : [
          !host && 'SMTP_HOST',
          !user && 'SMTP_USER',
          !password && (viaImapAccount ? 'SMTP_PASSWORD (or IMAP_PASSWORD)' : `SMTP_PASSWORD (the password of ${user ? 'the sender account' : 'SMTP_USER'})`),
        ]),
  ].filter(Boolean) as string[];
  return {
    when: e.MAIL_NOTIFY,
    missing,
    to,
    from,
    transport,
    smtp: { host: host ?? '', port, secure, user: user ?? '', password: password ?? '' },
    graph,
  };
});

/**
 * Session cache settings. The auth ENDPOINTS are not configured here: they live in the app's
 * login / step-up flows (config/apps/<profile>/auth.flows.ts, named in app profile › auth), which
 * the session manager runs to obtain tokens. Credentials are per role: see roleCredentials().
 */
export const authEnv = cached('auth', () =>
  parseGroup('auth', {
    AUTH_STORAGE_PATH: z.string().trim().default('runtime/session.json'),
    /** Re-login this long BEFORE the session actually expires. */
    SESSION_EXPIRY_SKEW_SECONDS: z.coerce.number().int().min(0).default(120),
    /** Re-mint the fresh token this long before its max age is reached. */
    FRESH_TOKEN_EXPIRY_SKEW_SECONDS: z.coerce.number().int().min(0).default(60),
  }),
);

export interface RoleCredentials {
  username: string;
  password: string;
  /** Address the role's OTP mail is sent to (filters a shared mailbox). Optional. */
  email?: string;
  /**
   * Stable client/device id for this role's logins: <PREFIX>_DEVICE_ID, else derived from the
   * prefix + username (same role = same device every run, so the API sees a known device).
   */
  deviceId: string;
}

/** Env var names holding one role's credentials (the prefix comes from the app profile's roles). */
export const roleEnvVars = (envPrefix: string) => ({
  username: `${envPrefix}_USERNAME`,
  password: `${envPrefix}_PASSWORD`,
  email: `${envPrefix}_EMAIL`,
  deviceId: `${envPrefix}_DEVICE_ID`,
});

/** Names of the required variables that are missing for this role ([] = configured). */
export function missingRoleEnv(envPrefix: string): string[] {
  const v = roleEnvVars(envPrefix);
  return [v.username, v.password].filter((k) => !process.env[k]?.trim());
}

/** One role's test-user credentials. Throws naming the missing variables, never values. */
export function roleCredentials(envPrefix: string, roleLabel = envPrefix): RoleCredentials {
  const missing = missingRoleEnv(envPrefix);
  if (missing.length) {
    throw new Error(`Credentials for role "${roleLabel}" are not configured: set ${missing.join(', ')} in .env (local) or as CI secrets.`);
  }
  const v = roleEnvVars(envPrefix);
  const email = process.env[v.email]?.trim();
  if (email && !z.string().email().safeParse(email).success) throw new Error(`${v.email} must be an email address`);
  const username = process.env[v.username]!.trim();
  const deviceId = process.env[v.deviceId]?.trim() || `qa-${createHash('sha256').update(`${envPrefix}|${username}`).digest('hex').slice(0, 29)}`;
  return { username, password: process.env[v.password]!, email: email || undefined, deviceId };
}

/** Where OTPs come from. "imap" reads the mailbox; "static" uses OTP_STATIC_VALUE (dev envs with a fixed OTP, local mocks). */
export const otpEnv = cached('otp', () => {
  const base = parseGroup('otp', {
    OTP_SOURCE: z.enum(['imap', 'static']).default('imap'),
    OTP_STATIC_VALUE: z.string().trim().optional(),
  });
  if (base.OTP_SOURCE === 'static') {
    if (!base.OTP_STATIC_VALUE) throw new Error('Environment group "otp" is not configured:\n  - OTP_STATIC_VALUE: is required when OTP_SOURCE=static');
    return { source: 'static' as const, staticValue: base.OTP_STATIC_VALUE };
  }
  return { source: 'imap' as const, imap: imapSettings() };
});

const imapSettings = () =>
  parseGroup('otp', {
    IMAP_HOST: nonEmpty,
    IMAP_PORT: int(993),
    IMAP_SECURE: bool(true),
    IMAP_USER: nonEmpty,
    IMAP_PASSWORD: nonEmpty,
    IMAP_MAILBOX: z.string().trim().default('INBOX'),
    OTP_FROM_FILTER: z.string().trim().optional(),
    OTP_SUBJECT_FILTER: z.string().trim().optional(),
    OTP_REGEX: z
      .string()
      .default('\\b(\\d{6})\\b')
      .refine((r) => {
        try {
          return new RegExp(r).source.includes('(');
        } catch {
          return false;
        }
      }, 'must be a valid regex with a capture group for the OTP'),
    OTP_WAIT_TIMEOUT_SECONDS: int(90),
    OTP_POLL_INTERVAL_SECONDS: int(5),
  });

export type ImapSettings = ReturnType<typeof imapSettings>;

/** Resolve a repo-relative path from an env var (paths in .env are repo-relative). */
export const fromRoot = (p: string) => (path.isAbsolute(p) ? p : path.join(ROOT_DIR, p));
