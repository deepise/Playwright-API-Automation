/**
 * Custom expect matchers for API responses. Failure messages show the request and the response
 * body with secrets masked.
 *
 *   await expect(res).toHaveStatus(401);            // or [400, 401]
 *   await expect(res).toHaveAppCode('1001');        // the API's error code field, or ['0001', '1001']
 *   await expect(res).toNotLeak([user.password]);   // plus stack traces / exception text, always
 *   await expect(res).toRespondWithin(5000);
 */
import type { APIResponse } from '@playwright/test';
import { responseInfo } from '../core/http/api-client';
import { activeSecrets } from '../core/http/secrets';
import { loadAppProfile } from '../core/config/app-profile';

/** Always forbidden in a response body: internals of the server. */
export const DEFAULT_LEAK_MARKERS = ['Exception', '"stack"', '\tat '];

const mask = (s: string) => activeSecrets()?.mask(s) ?? s;

async function describe(res: APIResponse): Promise<string> {
  const info = responseInfo(res);
  const body = mask(await res.text().catch(() => '')).slice(0, 1500);
  return `${info ? `${info.method} ${info.url}\n` : ''}response ${res.status()}: ${body || '(empty)'}`;
}

async function bodyJson(res: APIResponse): Promise<unknown> {
  try {
    return JSON.parse(await res.text());
  } catch {
    return undefined;
  }
}

/** Field of the error envelope holding the app's error code (profile errorCodeField, default "appCode"). */
function codeField(): string {
  try {
    return loadAppProfile().errorCodeField;
  } catch {
    return 'appCode';
  }
}

export const apiMatchers = {
  async toHaveStatus(this: { isNot: boolean }, res: APIResponse, expected: number | number[]) {
    const want = ([] as number[]).concat(expected);
    const pass = want.includes(res.status());
    const d = await describe(res);
    return {
      pass,
      name: 'toHaveStatus',
      message: () => `expected status ${this.isNot ? 'not ' : ''}${want.join(' or ')}, got ${res.status()}\n${d}`,
    };
  },

  async toHaveAppCode(this: { isNot: boolean }, res: APIResponse, expected: string | string[]) {
    const want = ([] as string[]).concat(expected).map(String);
    const field = codeField();
    const body = await bodyJson(res);
    const got = body && typeof body === 'object' ? (body as Record<string, unknown>)[field] : undefined;
    const pass = got !== undefined && want.includes(String(got));
    const d = await describe(res);
    return {
      pass,
      name: 'toHaveAppCode',
      message: () => `expected ${field} ${this.isNot ? 'not ' : ''}${want.join(' or ')}, got ${got === undefined ? '(none)' : JSON.stringify(got)}\n${d}`,
    };
  },

  async toNotLeak(this: { isNot: boolean }, res: APIResponse, values: Array<string | number | undefined | null> = []) {
    const text = await res.text().catch(() => '');
    const needles = [...DEFAULT_LEAK_MARKERS, ...values.filter((v): v is string | number => v !== undefined && v !== null && String(v) !== '').map(String)];
    const found = needles.filter((n) => text.includes(n));
    const d = await describe(res);
    return {
      pass: found.length === 0,
      name: 'toNotLeak',
      message: () => `response body contains ${found.length} forbidden value(s): ${found.map((f) => (DEFAULT_LEAK_MARKERS.includes(f) ? JSON.stringify(f) : '***')).join(', ')}\n${d}`,
    };
  },

  async toRespondWithin(this: { isNot: boolean }, res: APIResponse, ms: number) {
    const t = responseInfo(res)?.timeMs;
    return {
      pass: t !== undefined && t <= ms,
      name: 'toRespondWithin',
      message: () => `expected a response within ${ms}ms, took ${t ?? '?'}ms`,
    };
  },
};
