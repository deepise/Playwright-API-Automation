/**
 * A DOMAIN PACK bundles conventions for a business domain (banking, e-commerce, healthcare, …)
 * that the generic core can consume without knowing the domain. Activate packs in
 * config/project.config.ts › packs. Assertion helpers a pack exports are wired in src/app/expect.ts.
 */
export interface DomainPack {
  name: string;
  description: string;
  /** JSON keys masked in logs/reports. */
  sensitiveKeys: string[];
  /** Regexes that mask matching substrings in any logged string (e.g. long account numbers). */
  maskPatterns: { re: RegExp; replace: (match: string) => string }[];
  /** String formats for response-schema validation (name -> regex). */
  formats: Record<string, RegExp>;
  /** Extra "must never appear in a response" patterns for toNotLeakSensitiveData(). */
  leakPatterns: { re: RegExp; label: string }[];
  /** Path (repo-relative) of the pack's rules for Claude Code, imported from CLAUDE.md. */
  rulesFile?: string;
}
