/**
 * npm run trace:matrix
 * Requirement → tests coverage matrix (Markdown + CSV) for audit / sign-off.
 * Output: reports/traceability/matrix.{md,csv}
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { PATHS } from '../src/contracts/openapi-loader';
import { scanSpecs } from '../src/traceability/spec-scanner';
import { loadIndex, loadRequirementSets } from './_shared';

(async () => {
  const tests = (await scanSpecs()).filter((t) => t.reqs.length && !t.file.startsWith('tests/_framework'));
  const sets = await loadRequirementSets();
  const index = existsSync(PATHS.index) ? await loadIndex(PATHS.index) : undefined;

  const rows: string[][] = [['module', 'requirement', 'kind', 'idSource', 'tests', 'types', 'files']];
  let covered = 0, total = 0;
  for (const s of sets) {
    for (const r of s.requirements) {
      total++;
      const ts = tests.filter((t) => t.reqs.includes(r.id));
      if (ts.length) covered++;
      rows.push([s.page.module, r.id, r.kind, r.idSource, String(ts.length), [...new Set(ts.map((t) => t.type))].join(' '), [...new Set(ts.map((t) => t.file))].join(' ')]);
    }
  }

  const testedEndpoints = new Set(tests.flatMap((t) => t.endpoints));
  const untested = index ? Object.keys(index.endpoints).filter((k) => !testedEndpoints.has(k)) : [];

  await mkdir('reports/traceability', { recursive: true });
  await writeFile('reports/traceability/matrix.csv', rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');
  const md = [
    `# Traceability matrix`, '',
    `Requirements with ≥1 test: **${covered}/${total}** · Endpoints with no test: **${untested.length}${index ? '/' + Object.keys(index.endpoints).length : ''}**`, '',
    `| ${rows[0]!.join(' | ')} |`, `|${rows[0]!.map(() => '---').join('|')}|`,
    ...rows.slice(1).map((r) => `| ${r.join(' | ')} |`), '',
    untested.length ? `## Endpoints without tests\n\n${untested.map((u) => `- \`${u}\``).join('\n')}\n` : '',
  ].join('\n');
  await writeFile('reports/traceability/matrix.md', md);
  console.log(`✔ ${covered}/${total} requirements covered, ${untested.length} untested endpoints → reports/traceability/matrix.md`);
})();
