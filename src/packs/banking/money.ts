/**
 * Money is ALWAYS handled in integer minor units (paise/cents) inside tests.
 * Never use JS floats for amounts: 0.1 + 0.2 !== 0.3.
 * Convert at the API boundary with toApi()/fromApi() according to how your spec encodes money
 * (decimal string "1234.50", number 1234.5, or integer minor units 123450).
 */
export interface Money { minor: bigint; currency: string }

const DECIMALS: Record<string, number> = { INR: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3, BHD: 3 };
export const decimalsFor = (ccy: string) => DECIMALS[ccy] ?? 2;

export function money(amount: string | number | bigint, currency: string): Money {
  if (typeof amount === 'bigint') return { minor: amount, currency };
  return { minor: parseDecimal(String(amount), decimalsFor(currency)), currency };
}

export function parseDecimal(s: string, decimals: number): bigint {
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(s.trim().replace(/,/g, ''));
  if (!m) throw new Error(`Not a decimal amount: "${s}"`);
  const frac = (m[3] ?? '').padEnd(decimals, '0');
  if (frac.length > decimals && /[1-9]/.test(frac.slice(decimals))) throw new Error(`"${s}" has more than ${decimals} decimals`);
  const v = BigInt(m[2]! + frac.slice(0, decimals));
  return m[1] ? -v : v;
}

export function format(m: Money): string {
  const d = decimalsFor(m.currency);
  const neg = m.minor < 0n;
  const abs = (neg ? -m.minor : m.minor).toString().padStart(d + 1, '0');
  const out = d ? `${abs.slice(0, -d)}.${abs.slice(-d)}` : abs;
  return neg ? `-${out}` : out;
}

export const add = (a: Money, b: Money): Money => { same(a, b); return { minor: a.minor + b.minor, currency: a.currency }; };
export const sub = (a: Money, b: Money): Money => { same(a, b); return { minor: a.minor - b.minor, currency: a.currency }; };
export const eq = (a: Money, b: Money) => a.currency === b.currency && a.minor === b.minor;

function same(a: Money, b: Money) { if (a.currency !== b.currency) throw new Error(`Currency mismatch ${a.currency} vs ${b.currency}`); }

/** Encoding used by YOUR API – change once here when the spec tells you. */
export type ApiMoneyEncoding = 'decimal-string' | 'number' | 'minor-int';
export const API_MONEY_ENCODING: ApiMoneyEncoding = 'decimal-string';

export function toApi(m: Money): string | number {
  switch (API_MONEY_ENCODING) {
    case 'decimal-string': return format(m);
    case 'number': return Number(format(m));
    case 'minor-int': return Number(m.minor);
  }
}
export function fromApi(v: unknown, currency: string): Money {
  if (API_MONEY_ENCODING === 'minor-int') return { minor: BigInt(v as number), currency };
  return money(String(v), currency);
}
