import { expect as base } from '@playwright/test';
import project from '../../config/project.config';
import { ApiResponse } from '../core/http/api-response';
import { activePacks } from '../packs';

/**
 * Generic, application-agnostic matchers. Domain-specific ones (e.g. money) come from packs and are
 * merged in src/app/expect.ts. The error envelope shape is configured in config/project.config.ts.
 */
const describe = (r: ApiResponse) => `${r.toString()}\nbody: ${truncate(r.rawText)}`;
const truncate = (s: string, n = 1500) => (s.length > n ? s.slice(0, n) + '…' : s);

export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

const CORE_LEAKS: { re: RegExp; label: string }[] = [
  { re: /\bat [\w$.]+\([\w./]+:\d+:\d+\)|Exception in thread|\.java:\d+\)|Traceback \(most recent call last\)|\bat [\w.<>]+\([\w.]+\.cs:line \d+\)/, label: 'stack trace' },
  { re: /\b(SELECT|INSERT|UPDATE|DELETE)\b[\s\S]{0,40}\b(FROM|INTO|SET)\b|ORA-\d{5}|SQLSTATE|PG::|MongoServerError/i, label: 'SQL / DB error' },
  { re: /\b(?:10|172\.(?:1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}\b/, label: 'internal IP address' },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16}/, label: 'credential material' },
];

export const expect = base.extend({
  /** Status check with the full exchange in the failure message. */
  toHaveStatus(received: ApiResponse, expected: number | number[]) {
    const ok = ([] as number[]).concat(expected).includes(received.status);
    return { pass: ok, name: 'toHaveStatus', message: () => `expected status ${JSON.stringify(expected)} but got ${received.status}\n${describe(received)}` };
  },

  /** Body matches the response schema of the accepted OpenAPI snapshot for this status. */
  toMatchContract(received: ApiResponse, opts: { allowUndocumentedStatus?: boolean } = {}) {
    const c = received.contract;
    if (!c) return { pass: false, name: 'toMatchContract', message: () => 'No contract validator attached (is contracts/openapi.snapshot.json present?)' };
    const pass = (c.statusDocumented || Boolean(opts.allowUndocumentedStatus)) && (c.valid || !c.checked);
    return {
      pass, name: 'toMatchContract',
      message: () => [`Contract violation for ${received.toString()}`, !c.statusDocumented ? `  status ${received.status} is not documented in the spec` : '', ...c.errors.map((e) => `  - ${e}`)].filter(Boolean).join('\n'),
    };
  },

  /** Error contract: status + domain error code (+ optional offending field), per project errorEnvelope. */
  toBeApiError(received: ApiResponse, status: number, code?: string, field?: string) {
    const env = project.errorEnvelope;
    const b = received.body;
    const actualCode = getPath(b, env.codePath);
    const message = getPath(b, env.messagePath);
    const details = env.detailsPath ? getPath(b, env.detailsPath) : undefined;
    const problems: string[] = [];
    if (received.status !== status) problems.push(`status ${received.status} != ${status}`);
    if (typeof actualCode !== 'string' && typeof actualCode !== 'number') problems.push(`no error code at "${env.codePath}"`);
    if (typeof message !== 'string') problems.push(`no error message at "${env.messagePath}"`);
    if (code && String(actualCode) !== code) problems.push(`code "${String(actualCode)}" != "${code}"`);
    if (field && !(Array.isArray(details) && details.some((d) => (d as Record<string, unknown>)?.[env.detailFieldKey] === field))) {
      problems.push(`no error detail for field "${field}" at "${env.detailsPath}"`);
    }
    return { pass: problems.length === 0, name: 'toBeApiError', message: () => `${problems.join('; ')}\n${describe(received)}` };
  },

  /** No stack traces, SQL, internal hosts, credentials (+ pack patterns, e.g. card numbers) in a response. */
  toNotLeakSensitiveData(received: ApiResponse) {
    const t = received.rawText;
    const patterns = [...CORE_LEAKS, ...activePacks().flatMap((p) => p.leakPatterns)];
    const leaks = patterns.filter((p) => p.re.test(t)).map((p) => p.label);
    return { pass: leaks.length === 0, name: 'toNotLeakSensitiveData', message: () => `Sensitive data in response: ${leaks.join(', ')}\n${describe(received)}` };
  },
});
