import { z } from 'zod';

/**
 * Every environment file must satisfy this schema. Secrets are NEVER stored in
 * these files – only the *names* of the env vars that hold them.
 */
export const EnvironmentSchema = z.object({
  name: z.enum(['dev', 'qa', 'uat', 'preprod']),
  baseUrl: z.string().url(),
  /** Live OpenAPI JSON. Fetched at the start of every generation/drift run. */
  openApiUrl: z.string().url(),

  /**
   * Auth strategies. Configure only those your API uses; tests pick one per request via AuthMode:
   * { kind: 'client' } | { kind: 'user', persona } | { kind: 'apiKey' } | { kind: 'none' } | { kind: 'raw', token }.
   * mTLS: add `clientCertificates` to the Playwright `use` block in playwright.config.ts.
   */
  auth: z.object({
    /** Default strategy for clients that don't override `defaultAuth`. */
    default: z.enum(['client', 'apiKey', 'none']).default('client'),
    tokenUrl: z.string().url().optional(),
    /** OAuth2 client-credentials (service-to-service). */
    clientCredentials: z.object({
      clientIdEnv: z.string(),
      clientSecretEnv: z.string(),
      scope: z.string().optional(),
      audience: z.string().optional(),
    }).optional(),
    /**
     * OAuth2 user tokens per named persona. Grant `password` (ROPC) is implemented; add other
     * grants (auth-code + PKCE, token-exchange) as strategies in src/core/auth/token-provider.ts.
     */
    userTokens: z.object({
      grant: z.enum(['password', 'token-exchange']),
      clientIdEnv: z.string(),
      clientSecretEnv: z.string().optional(),
      scope: z.string().optional(),
      personas: z.record(z.string(), z.object({ usernameEnv: z.string(), passwordEnv: z.string() })),
    }).optional(),
    /** Static API key sent in a header. */
    apiKey: z.object({ headerName: z.string().default('X-API-Key'), valueEnv: z.string() }).optional(),
    /** Refresh tokens this many seconds before they expire. */
    refreshSkewSeconds: z.number().int().nonnegative().default(60),
  }),

  http: z.object({
    timeoutMs: z.number().int().positive().default(30_000),
    /** Retries are only applied to idempotent requests (see BaseApiClient). */
    maxRetries: z.number().int().min(0).max(5).default(2),
    retryBaseDelayMs: z.number().int().positive().default(300),
    extraHeaders: z.record(z.string(), z.string()).default({}),
  }),

  safety: z.object({
    /** Tests tagged @destructive are skipped unless this is true (set false on shared envs). */
    allowDestructive: z.boolean(),
  }),

  /** Per-environment settings for active domain packs, keyed by pack name (e.g. banking: { currency }). */
  packSettings: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),

  testData: z.object({
    /** JSON file with pre-provisioned (KYC-approved etc.) accounts. Path may come from env. */
    seededPoolFile: z.string(),
    /** Prefix stamped on every synthetic entity so cleanup jobs can find leftovers. */
    syntheticPrefix: z.string().min(3),
  }),

  confluence: z.object({
    baseUrl: z.string().url(),
    defaultSpaceKey: z.string(),
  }),
});

export type EnvironmentConfig = z.infer<typeof EnvironmentSchema>;
