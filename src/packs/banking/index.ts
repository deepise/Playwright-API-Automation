import type { DomainPack } from '../types';

/** Banking / financial-services pack. */
export const bankingPack: DomainPack = {
  name: 'banking',
  description: 'Money in integer minor units, conservation/balance assertions, financial identifiers, PAN/account masking.',
  sensitiveKeys: ['pin', 'otp', 'cvv', 'cardNumber', 'pan', 'accountNumber', 'iban', 'aadhaar', 'panNumber', 'ssn', 'dateOfBirth', 'dob', 'mobileNumber'],
  maskPatterns: [
    // Keep last 4 digits of long numeric identifiers (account numbers, card PANs).
    { re: /\b\d{8,19}\b/g, replace: (m) => '*'.repeat(m.length - 4) + m.slice(-4) },
  ],
  formats: {
    decimal: /^-?\d+(\.\d+)?$/,
    iban: /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/,
    ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  },
  leakPatterns: [{ re: /\b\d{13,19}\b/, label: 'possible unmasked card/account number' }],
  rulesFile: 'src/packs/banking/RULES.md',
};

// Helpers are imported directly by tests/app code (kept out of this index so the core logger
// and CLI scripts don't pull in @playwright/test or faker):
//   import { money, toApi } from '../src/packs/banking/money';
//   import { expectConserved } from '../src/packs/banking/assertions';
