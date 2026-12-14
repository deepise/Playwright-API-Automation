import project from '../../config/project.config';
import { activePacks } from '../packs';

/**
 * Minimal structured logger with secret/PII masking. Everything that leaves the process
 * (console, report attachments) MUST go through `mask()`.
 * Masked keys = core defaults + active packs + config/project.config.ts › sensitiveKeys.
 */
type Level = 'info' | 'debug' | 'trace';
const order: Record<Level, number> = { info: 0, debug: 1, trace: 2 };
const current: Level = (process.env.API_LOG_LEVEL as Level) ?? 'info';

const norm = (k: string) => k.toLowerCase().replace(/[-_]/g, '');
const CORE_KEYS = ['authorization', 'cookie', 'set-cookie', 'access_token', 'refresh_token', 'id_token', 'client_secret', 'password', 'secret', 'api_key', 'x-api-key', 'email', 'phone'];

let keys: Set<string> | undefined;
function sensitiveKeys(): Set<string> {
  keys ??= new Set([...CORE_KEYS, ...activePacks().flatMap((p) => p.sensitiveKeys), ...project.sensitiveKeys].map(norm));
  return keys;
}

function maskString(s: string): string {
  let out = s.replace(/\b(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/g, '$1***');
  for (const p of activePacks()) for (const m of p.maskPatterns) out = out.replace(m.re, m.replace);
  return out;
}

export function mask<T>(value: T): T {
  if (value == null) return value;
  if (typeof value === 'string') return maskString(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => mask(v)) as unknown as T;
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sensitiveKeys().has(norm(k)) ? '***' : mask(v);
    }
    return out as T;
  }
  return value;
}

function emit(level: Level, msg: string, data?: unknown): void {
  if (order[level] > order[current]) return;
  const line = { ts: new Date().toISOString(), level, msg, ...(data ? { data: mask(data) } : {}) };
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(line));
}

export const log = {
  info: (m: string, d?: unknown) => emit('info', m, d),
  debug: (m: string, d?: unknown) => emit('debug', m, d),
  trace: (m: string, d?: unknown) => emit('trace', m, d),
};
