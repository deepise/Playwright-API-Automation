import type { EnvironmentConfig } from '../env.schema';

/**
 * DEV environment. Replace the placeholder hosts with your real ones.
 * To add QA/UAT later: copy this file to qa.ts / uat.ts, adjust, and register it
 * in config/index.ts. Nothing else in the framework needs to change.
 */
const dev: EnvironmentConfig = {
  name: 'dev',
  baseUrl: process.env.API_BASE_URL ?? 'https://api.dev.example.internal',
  openApiUrl: process.env.OPENAPI_URL ?? 'https://api.dev.example.internal/v3/api-docs',

  auth: {
    default: 'client',
    tokenUrl: process.env.OAUTH_TOKEN_URL ?? 'https://idp.dev.example.internal/oauth2/token',
    clientCredentials: {
      clientIdEnv: 'OAUTH_CLIENT_ID',
      clientSecretEnv: 'OAUTH_CLIENT_SECRET',
      scope: process.env.OAUTH_CLIENT_SCOPE,
    },
    userTokens: {
      grant: 'password',
      clientIdEnv: 'OAUTH_USER_CLIENT_ID',
      clientSecretEnv: 'OAUTH_USER_CLIENT_SECRET',
      scope: process.env.OAUTH_USER_SCOPE ?? 'openid',
      personas: {
        // Named personas -> env vars. Rename to your app's roles (e.g. buyer/seller, patient/clinician).
        retailCustomer: { usernameEnv: 'TEST_USER_RETAIL_USERNAME', passwordEnv: 'TEST_USER_RETAIL_PASSWORD' },
        branchOperator: { usernameEnv: 'TEST_USER_OPERATOR_USERNAME', passwordEnv: 'TEST_USER_OPERATOR_PASSWORD' },
      },
    },
    // apiKey: { headerName: 'X-API-Key', valueEnv: 'API_KEY' },
    refreshSkewSeconds: 60,
  },

  http: {
    timeoutMs: 30_000,
    maxRetries: 2,
    retryBaseDelayMs: 300,
    extraHeaders: { 'X-Channel': 'API-TEST' },
  },

  safety: {
    allowDestructive: true,
  },

  // Settings for packs enabled in config/project.config.ts (remove if the app uses no packs).
  packSettings: {
    banking: {
      currency: 'INR',
      maxTransferMinorUnits: 1_000_000, // 10,000.00 in a 2-decimal currency
    },
  },

  testData: {
    seededPoolFile: process.env.SEEDED_POOL_FILE ?? 'test-data/seeded/dev.json',
    syntheticPrefix: 'ATF',
  },

  confluence: {
    baseUrl: process.env.CONFLUENCE_BASE_URL ?? 'https://your-org.atlassian.net/wiki',
    defaultSpaceKey: process.env.CONFLUENCE_SPACE_KEY ?? 'BRD',
  },
};

export default dev;
