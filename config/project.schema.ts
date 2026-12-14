import { z } from 'zod';

/**
 * PROJECT PROFILE SCHEMA — everything that differs between applications lives in
 * config/project.config.ts. The framework core (src/core, contracts, requirements,
 * traceability, flows, fixtures) reads only from here and never hard-codes a business domain.
 */
export const ProjectSchema = z.object({
  /** Human name of the application under test (reports, Allure, PR titles). */
  appName: z.string().min(1),

  /** Optional domain packs to activate (src/packs/<name>). e.g. ['banking']. Empty = none. */
  packs: z.array(z.string()).default([]),

  /** Tag vocabulary. `domains` are YOUR functional areas (usually = OpenAPI tags, kebab-cased). */
  tags: z.object({
    domains: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).min(1),
    types: z.array(z.string()).default(['positive', 'negative', 'boundary', 'schema', 'auth', 'e2e', 'idempotency', 'concurrency']),
    suites: z.array(z.string()).default(['smoke', 'regression', 'nightly']),
    modifiers: z.array(z.string()).default(['critical', 'destructive', 'seeded', 'slow', 'quarantine', 'drift']),
  }),

  /** Shape of the API's error response, as JSON paths (dot notation). */
  errorEnvelope: z.object({
    codePath: z.string().default('code'),
    messagePath: z.string().default('message'),
    /** Array of field-level errors; omit if the API has none. */
    detailsPath: z.string().optional(),
    /** Key inside each detail that names the offending field. */
    detailFieldKey: z.string().default('field'),
  }),

  /** Extra JSON keys to mask in logs/reports (case/underscore-insensitive), on top of core + pack defaults. */
  sensitiveKeys: z.array(z.string()).default([]),

  /** Extra string formats used by the spec (name -> regex source), on top of ajv-formats + packs. */
  customFormats: z.record(z.string(), z.string()).default({}),

  brd: z.object({
    /** Regex sources for explicit requirement IDs in the BRD, tried in order. */
    idPatterns: z.array(z.string()).min(1),
    /** Headings under which un-numbered list items count as requirements. */
    requirementSectionKeywords: z.array(z.string()).default([
      'requirement', 'business rule', 'rule', 'acceptance', 'criteria', 'validation', 'functional',
      'scenario', 'constraint', 'limit', 'eligibility', 'error handling',
    ]),
    /** Child pages whose title matches any of these are skipped when walking a BRD page tree. */
    ignorePageTitlePatterns: z.array(z.string()).default(['^archive', 'change ?log', 'revision history', '^draft[: ]', 'meeting notes']),
  }),
});

export type ProjectConfig = z.infer<typeof ProjectSchema>;
