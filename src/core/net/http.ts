/**
 * Minimal fetch wrapper for the local fetch scripts: timeout, retries on network errors / 429 / 5xx,
 * and error messages that never include request headers (they carry credentials).
 */
export interface GetOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function httpGet(url: string, opts: GetOptions = {}): Promise<{ text: string; contentType: string }> {
  const { headers = {}, timeoutMs = 30_000, retries = 3 } = opts;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
      const text = await res.text();
      if (res.ok) return { text, contentType: res.headers.get('content-type') ?? '' };

      const retryable = res.status === 429 || res.status >= 500;
      const msg = `GET ${url} -> HTTP ${res.status} ${res.statusText}: ${text.slice(0, 300).replace(/\s+/g, ' ')}`;
      if (!retryable || attempt === retries) {
        const hint =
          res.status === 401 ? ' (check credentials)' : res.status === 403 ? ' (authenticated, but no permission)' : res.status === 404 ? ' (wrong URL or ID?)' : '';
        throw new HttpError(res.status, msg + hint);
      }
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      lastErr = new HttpError(res.status, msg);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      lastErr = e;
      if (attempt === retries) break;
      await sleep(1000 * 2 ** attempt);
    }
  }
  const cause = lastErr instanceof Error ? (lastErr.cause instanceof Error ? lastErr.cause.message : lastErr.message) : String(lastErr);
  throw new Error(`GET ${url} failed after ${retries + 1} attempts: ${cause}`);
}

/** "Header-Name: value" -> { "Header-Name": "value" } */
export function parseHeaderLine(line?: string): Record<string, string> {
  if (!line) return {};
  const i = line.indexOf(':');
  return { [line.slice(0, i).trim()]: line.slice(i + 1).trim() };
}

/** Filesystem-safe UTC timestamp: 2026-12-15T10-30-05Z */
export const fileTimestamp = (d = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/:/g, '-');
