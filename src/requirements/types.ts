/** A single Confluence page captured as Markdown (via Atlassian MCP or REST). */
export interface BrdSnapshot {
  pageId: string;
  title: string;
  spaceKey: string;
  /** Confluence page version number – lets us detect BRD edits between runs. */
  version: number;
  url: string;
  fetchedAt: string;
  source: 'atlassian-mcp' | 'confluence-rest' | 'manual';
  /** Logical module this BRD belongs to (as named in traceability/<module>.map.yaml). */
  module: string;
  /** Parent page ID; undefined for a root page. */
  parentId?: string;
  /** Root page of the BRD tree this page was fetched under. */
  rootPageId?: string;
  /** Titles from the root down to (but excluding) this page, e.g. ["Payments BRD", "Transfers"]. */
  ancestors: string[];
  /** Number of child pages/folders (a parent page often holds only an overview). */
  childCount: number;
  /** Page body as Markdown. */
  markdown: string;
}

/**
 * requirements/brd/<module>/_tree.json – the BRD page hierarchy for a module, written alongside the
 * per-page snapshots. Files are flat (<pageId>.md) so they survive page moves; the tree lives here.
 */
export interface BrdTreeManifest {
  module: string;
  rootPageIds: string[];
  fetchedAt: string;
  source: BrdSnapshot['source'];
  pages: BrdTreeNode[];
}

export interface BrdTreeNode {
  pageId: string;
  title: string;
  /** 'page' has a snapshot file; 'folder' is a Confluence folder (structure only, no body). */
  type: 'page' | 'folder';
  parentId: string | null;
  depth: number;
  version?: number;
  /** Titles root → this page. */
  path: string[];
  /** Why this node wasn't snapshotted (ignored title, excluded ID, depth limit). */
  skipped?: string;
}

export type RequirementKind = 'functional' | 'business-rule' | 'validation' | 'acceptance' | 'non-functional' | 'other';

export interface Requirement {
  /** Explicit ID from the BRD (e.g. BRD-PAY-012) or a derived stable ID (DRV-<pageId>-<section-slug>-<n>). */
  id: string;
  idSource: 'explicit' | 'derived';
  kind: RequirementKind;
  pageId: string;
  /** Page path root → page, e.g. "Payments BRD > Transfers > Limits". */
  pagePath: string;
  /** Heading path inside the page, e.g. "Business Rules > Daily limits". */
  section: string;
  text: string;
  priority?: string;
  /** sha256 of normalized text – changes when the BRD wording changes even if the ID doesn't. */
  contentHash: string;
  /** Hints extracted for reconciliation with the OpenAPI spec. */
  mentions: { fields: string[]; endpoints: string[]; statusCodes: number[]; quantities: string[] };
}

export interface RequirementSet {
  page: Omit<BrdSnapshot, 'markdown'>;
  extractedAt: string;
  requirements: Requirement[];
  /** e.g. duplicate IDs, sections with no extractable requirements, mixed ID schemes. */
  warnings: string[];
}
