import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { validateTrace } from './trace';

/**
 * Static scan of spec files for `trace({...})` declarations. Static (regex) rather than
 * runtime so it works without hitting any environment and can gate PRs in seconds.
 */
export interface ScannedTest {
  file: string;
  line: number;
  title?: string;
  reqs: string[];
  endpoints: string[];
  type?: string;
  suites: string[];
  domain?: string;
  modifiers: string[];
  problems: string[];
}

export async function scanSpecs(root = 'tests'): Promise<ScannedTest[]> {
  const files = await walk(root);
  const out: ScannedTest[] = [];
  for (const file of files.filter((f) => f.endsWith('.spec.ts'))) {
    const src = await readFile(file, 'utf8');
    out.push(...scanSource(relative(process.cwd(), file), src));
  }
  return out;
}

export function scanSource(file: string, src: string): ScannedTest[] {
  const out: ScannedTest[] = [];
  // Matches test('title', trace({...}) and test(title(...,'x'), trace({...})
  const testRe = /\btest(?:\.(?:only|skip|fixme|fail))?\(\s*([\s\S]*?),\s*trace\(\s*(\{[\s\S]*?\})\s*\)/g;
  for (const m of src.matchAll(testRe)) {
    const body = m[2]!;
    const line = src.slice(0, m.index).split('\n').length;
    const t: ScannedTest = {
      file, line,
      title: /^['"`]([\s\S]*)['"`]$/.exec(m[1]!.trim())?.[1],
      reqs: listOrOne(body, 'req'),
      endpoints: listOrOne(body, 'endpoint'),
      type: /type:\s*['"](\w+)['"]/.exec(body)?.[1],
      suites: listOrOne(body, 'suites'),
      domain: /domain:\s*['"](\w+)['"]/.exec(body)?.[1],
      modifiers: listOrOne(body, 'modifiers'),
      problems: [],
    };
    t.problems.push(...validateTrace({ req: t.reqs, endpoint: t.endpoints, type: t.type, suites: t.suites, domain: t.domain, modifiers: t.modifiers }));
    if (t.title && t.reqs[0] && !t.title.includes(`[${t.reqs[0]}]`)) t.problems.push(`title must start with [${t.reqs[0]}]`);
    out.push(t);
  }
  // Tests declared WITHOUT trace() – always a violation.
  const allTests = [...src.matchAll(/^\s*test(?:\.(?:only|skip|fixme|fail))?\(/gm)].length;
  if (allTests > out.length) {
    out.push({ file, line: 0, reqs: [], endpoints: [], suites: [], modifiers: [], problems: [`${allTests - out.length} test(s) declared without trace()`] });
  }
  if (/\btest\.only\(/.test(src)) out.push({ file, line: 0, reqs: [], endpoints: [], suites: [], modifiers: [], problems: ['test.only committed'] });
  return out;
}

function listOrOne(body: string, key: string): string[] {
  const arr = new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`).exec(body);
  if (arr) return [...arr[1]!.matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]!);
  const one = new RegExp(`${key}:\\s*['"\`]([^'"\`]+)['"\`]`).exec(body);
  return one ? [one[1]!] : [];
}

async function walk(dir: string): Promise<string[]> {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return []; }
  const out: string[] = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}
