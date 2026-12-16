/**
 * Secret masking for logs, reports and assertion messages: every registered value (passwords,
 * tokens, OTPs) is replaced by ***, and so is the value of any JSON key that looks secret.
 */
const SECRET_KEY = /^(.*token|.*password|.*secret|otp|code|pin|cvv)$/i;
const MIN_LEN = 4;

export class Secrets {
  private readonly values = new Set<string>();

  add(v: unknown): void {
    if (typeof v === 'string' && v.length >= MIN_LEN) this.values.add(v);
  }

  mask(text: string): string {
    let out = text;
    for (const s of [...this.values].sort((a, b) => b.length - a.length)) out = out.split(s).join('***');
    return out;
  }

  /** Mask a body for logging: secret-looking keys and registered values. */
  maskBody(body: unknown): unknown {
    if (typeof body === 'string') {
      try {
        return this.maskBody(JSON.parse(body));
      } catch {
        return this.mask(body);
      }
    }
    return JSON.parse(this.mask(JSON.stringify(maskKeys(body)) ?? 'null'));
  }
}

function maskKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(maskKeys);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, SECRET_KEY.test(k) && (typeof x === 'string' || typeof x === 'number') ? '***' : maskKeys(x)]),
    );
  }
  return v;
}

/** Secrets of the running test (set by the Playwright fixtures; used by the custom matchers). */
let active: Secrets | undefined;
export const setActiveSecrets = (s: Secrets | undefined) => {
  active = s;
};
export const activeSecrets = () => active;
