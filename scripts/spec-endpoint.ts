/**
 * npm run spec:endpoint -- "POST /transfers"        (by key)
 * npm run spec:endpoint -- createTransfer           (by operationId)
 * npm run spec:endpoint -- --tag=Payments           (all endpoints for a tag, keys only)
 * npm run spec:endpoint -- "POST /transfers" --live (read the live index instead of the baseline)
 *
 * Prints the normalized endpoint contract. Claude Code uses this instead of reading the whole spec.
 */
import { PATHS } from '../src/contracts/openapi-loader';
import { fail, flag, loadIndex, opt, positional } from './_shared';

(async () => {
  const index = await loadIndex(flag('live') ? PATHS.liveIndex : PATHS.index);
  const tag = opt('tag');
  if (tag) {
    const keys = Object.values(index.endpoints).filter((e) => e.tags.includes(tag)).map((e) => `${e.key}${e.operationId ? `  (${e.operationId})` : ''}${e.deprecated ? '  [deprecated]' : ''}`);
    console.log(keys.join('\n') || `(no endpoints tagged ${tag})`);
    return;
  }
  const q = positional().join(' ');
  if (!q) fail('Usage: npm run spec:endpoint -- "<METHOD /path>" | <operationId> | --tag=<Tag>');
  const hit = index.endpoints[q] ?? Object.values(index.endpoints).find((e) => e.operationId === q);
  if (!hit) fail(`No endpoint "${q}". Try --tag=<Tag> to list.`);
  console.log(JSON.stringify(hit, null, 2));
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
