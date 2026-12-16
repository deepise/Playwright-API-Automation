/** Random test values (no real personal data). */
import { randomInt, randomUUID } from 'node:crypto';

const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const random = {
  /** Letters and digits. */
  string: (length = 12) => Array.from({ length }, () => ALNUM[randomInt(ALNUM.length)]).join(''),
  digits: (length = 6) => Array.from({ length }, () => randomInt(10)).join(''),
  int: (min = 0, max = 1_000_000) => randomInt(min, max + 1),
  uuid: () => randomUUID(),
  /** A unique address on the reserved example.test domain (never delivered). */
  email: (prefix = 'qa') => `${prefix}+${randomUUID().slice(0, 8)}@example.test`,
};
