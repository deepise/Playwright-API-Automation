import 'dotenv/config';
import { EnvironmentSchema, type EnvironmentConfig } from './env.schema';
import dev from './environments/dev';

/** Register new environments here (qa, uat, preprod) when they come online. */
const registry: Record<string, EnvironmentConfig> = { dev };

let cached: EnvironmentConfig | undefined;

export function loadEnvironment(name = process.env.TEST_ENV ?? 'dev'): EnvironmentConfig {
  if (cached && cached.name === name) return cached;
  const raw = registry[name];
  if (!raw) {
    throw new Error(`Unknown TEST_ENV "${name}". Registered: ${Object.keys(registry).join(', ')}`);
  }
  cached = EnvironmentSchema.parse(raw);
  return cached;
}

/** Read a secret by env-var name; fail loudly (never default a secret). */
export function secret(envVarName: string): string {
  const v = process.env[envVarName];
  if (!v) throw new Error(`Missing required secret env var: ${envVarName}`);
  return v;
}

export type { EnvironmentConfig };
