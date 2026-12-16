/** Maps spec operations and BRD pages to app-profile modules. Generic: rules come from the profile. */
import type { ModuleDef } from './app-profile.schema';

/** Segment-aware: "/cards" matches "/cards" and "/cards/{id}", not "/cardsx". */
export function pathHasPrefix(path: string, prefix: string): boolean {
  const p = prefix.replace(/\/+$/, '');
  return p === '' || path === p || path.startsWith(`${p}/`);
}

export function modulesForOperation(op: { path: string; tags: string[] }, modules: ModuleDef[]): string[] {
  const tags = new Set(op.tags.map((t) => t.toLowerCase()));
  return modules
    .filter((m) => m.swagger.tags.some((t) => tags.has(t.toLowerCase())) || m.swagger.pathPrefixes.some((p) => pathHasPrefix(op.path, p)))
    .map((m) => m.key);
}

export interface BrdPageRef {
  pageId: string;
  title: string;
  /** Root first, parent last. */
  ancestors: Array<{ pageId: string; title: string }>;
}

/**
 * A page maps to a module when:
 *  - its id or any ancestor id is listed in module.brd.pageIds (explicit, always wins), or
 *  - its own title matches module.brd.titlePatterns; if nothing matches the page's own title,
 *    it inherits the matches of its NEAREST ancestor that has any;
 *  - minus modules that list the page itself in brd.excludePageIds.
 */
export function modulesForBrdPage(page: BrdPageRef, modules: ModuleDef[]): string[] {
  const ids = new Set([page.pageId, ...page.ancestors.map((a) => a.pageId)]);
  const explicit = modules.filter((m) => m.brd.pageIds.some((id) => ids.has(id))).map((m) => m.key);

  const byTitle = (title: string) =>
    modules.filter((m) => m.brd.titlePatterns.some((p) => new RegExp(p, 'i').test(title))).map((m) => m.key);

  let inferred = byTitle(page.title);
  for (let i = page.ancestors.length - 1; !inferred.length && i >= 0; i--) inferred = byTitle(page.ancestors[i]!.title);

  const excluded = new Set(modules.filter((m) => m.brd.excludePageIds.includes(page.pageId)).map((m) => m.key));
  return [...new Set([...explicit, ...inferred])].filter((k) => !excluded.has(k));
}
