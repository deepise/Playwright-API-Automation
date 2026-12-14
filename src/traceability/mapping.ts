import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

/**
 * traceability/<module>.map.yaml – the reviewed, human-readable bridge between BRD
 * requirements and OpenAPI operations. Claude Code proposes changes to it; humans approve
 * them in the PR. Tests reference requirement IDs; this file says which endpoint/fields
 * each requirement is about.
 *
 * Field reference syntax (relative to each mapped endpoint):
 *   request:amount.value      response:availableBalance      response.201:accountId
 *   query:fromDate            path:accountId                 header:Idempotency-Key
 */
const FieldRef = z.string().regex(/^(request|response(\.\d{3})?|query|path|header):[\w.[\]\-<>$]+$/, 'bad field ref');

export const MappingFileSchema = z.object({
  module: z.string(),
  /**
   * Where this module's BRD lives in Confluence. A BRD is a page TREE: give the parent page ID(s);
   * every descendant page is fetched (minus exclusions). Use `pages` for extra standalone pages.
   */
  brd: z.object({
    roots: z.array(z.object({
      pageId: z.string().regex(/^\d+$/, 'Confluence page IDs are numeric'),
      includeDescendants: z.boolean().default(true),
      /** Limit depth below the root (0 = root only). Omit for the whole tree. */
      maxDepth: z.number().int().min(0).optional(),
      /** Child pages (and their subtrees) to skip, e.g. an "Archive" or "Superseded" branch. */
      excludePageIds: z.array(z.string()).default([]),
    })).default([]),
    pages: z.array(z.string()).default([]),
  }).refine((b) => b.roots.length + b.pages.length > 0, 'brd needs at least one root or page'),
  /** OpenAPI tags owned by this module (used to find endpoints with no requirement). */
  openApiTags: z.array(z.string()).default([]),
  mappings: z.array(z.object({
    req: z.string(),
    /** contentHash of the requirement when it was last mapped – reconcile flags edits. */
    hash: z.string().optional(),
    endpoints: z.array(z.string().regex(/^(GET|POST|PUT|PATCH|DELETE) \//)).default([]),
    fields: z.array(FieldRef).default([]),
    status: z.enum(['mapped', 'partial', 'brd-only', 'not-api-testable', 'needs-clarification']),
    notes: z.string().optional(),
  })),
  /** Acknowledged spec-only surface (no BRD requirement), so it isn't re-flagged every run. */
  schemaOnly: z.array(z.object({ endpoint: z.string(), field: FieldRef.optional(), reason: z.string() })).default([]),
});

export type MappingFile = z.infer<typeof MappingFileSchema>;

export const mappingPath = (module: string) => resolve('traceability', `${module}.map.yaml`);

export async function loadMapping(module: string): Promise<MappingFile | undefined> {
  const p = mappingPath(module);
  if (!existsSync(p)) return undefined;
  return MappingFileSchema.parse(parseYaml(await readFile(p, 'utf8')));
}
