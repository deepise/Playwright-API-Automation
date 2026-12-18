/**
 * Static scan of .spec.ts files (nothing is executed): test IDs, titles, tags and the endpoints each
 * test uses. Used for coverage in generation briefs, update impact and validate:tests. Approximate:
 *  - COVERAGE (subjects): the endpoint named by the enclosing test.describe('METHOD /path') title;
 *  - IMPACT (endpoints): every endpoint the test's body calls via api.<method>(<path literal or const>),
 *    plus the describe's; calls in helper functions outside test bodies count for the whole file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { normalizePathKey } from '../swagger/openapi';

export const TEST_ID = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3,})\b/;
const METHODS = 'get|post|put|patch|delete|head';

export interface EndpointCall {
  /** Normalised match key, e.g. "POST /api/v1/x/{}" (same as NormalizedOperation.key). */
  key: string;
  method: string;
  path: string;
  /** Offset in the source. */
  index: number;
}

export interface ScannedTest {
  id?: string;
  title: string;
  line: number;
  tags: string[];
  /** Match keys of endpoints this test calls (or names in its describe title): what a spec change can break. */
  endpoints: string[];
  /**
   * Endpoints this test is ABOUT (coverage): the "METHOD /path" of its describe title. An API test
   * without such a title falls back to the endpoints it calls; E2E flows cover no single endpoint.
   * A call made only to arrange or check state (e.g. a GET after a create) is not coverage.
   */
  subjects: string[];
}

export interface ScannedFile {
  file: string; // repo-relative, forward slashes
  tests: ScannedTest[];
  /** Endpoints called outside any test body (helper functions). */
  helperEndpoints: string[];
}

/** Comments blanked out (same length, so offsets and line numbers stay valid). */
export function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (c, pre: string) => pre + ' '.repeat(c.length - pre.length));
}

export const endpointKey = (method: string, p: string) =>
  `${method.toUpperCase()} ${normalizePathKey(p.replace(/\$\{[^}]+\}/g, '{x}').split('?')[0]!)}`;

/** api.<method>('/path' | CONST) calls; CONST resolved from `const CONST = '/path'` in the same file. */
export function endpointCalls(code: string): EndpointCall[] {
  const consts = new Map([...code.matchAll(/const\s+([A-Za-z_]\w*)\s*=\s*(['"`])(\/[^'"`]*)\2/g)].map((m) => [m[1]!, m[3]!]));
  const out: EndpointCall[] = [];
  const re = new RegExp(`\\bapi(?:\\.as\\([^)]*\\))?\\.(${METHODS})\\(\\s*(?:(['"\`])(\\/[^'"\`]*)\\2|([A-Za-z_]\\w*))`, 'g');
  for (const m of code.matchAll(re)) {
    const p = m[3] ?? consts.get(m[4] ?? '');
    if (!p) continue;
    out.push({ key: endpointKey(m[1]!, p), method: m[1]!.toUpperCase(), path: p, index: m.index! });
  }
  return out;
}

export function scanSpecSource(file: string, src: string): ScannedFile {
  const code = stripComments(src);
  const lineOf = (i: number) => code.slice(0, i).split('\n').length;
  const calls = endpointCalls(code);

  const describes = [...code.matchAll(new RegExp(`test\\.describe(?:\\.\\w+)?\\(\\s*(['"\`])(${METHODS.toUpperCase()}) (\\/[^'"\`]*)\\1`, 'g'))].map((m) => ({
    index: m.index!,
    key: endpointKey(m[2]!, m[3]!),
  }));

  // test( / test.fixme( / test.only( ... with a string title: each starts a test "segment".
  const starts = [...code.matchAll(/\btest(?:\.(?:only|fixme|skip|fail|slow))?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].filter((m) => !/^\s*$/.test(m[2]!));
  const tests: ScannedTest[] = [];
  const inTest = new Set<number>();
  starts.forEach((m, i) => {
    const from = m.index!;
    const to = i + 1 < starts.length ? starts[i + 1]!.index! : code.length;
    const seg = code.slice(from, to);
    const title = m[2]!.replace(/\\(.)/g, '$1');
    const tagSrc = seg.match(/\btag\s*:\s*(\[[^\]]*\]|(['"`])[^'"`]*\2)/)?.[1] ?? '';
    const tags = [...tagSrc.matchAll(/['"`](@?[\w-]+)['"`]/g)].map((t) => (t[1]!.startsWith('@') ? t[1]! : `@${t[1]}`));
    const own = calls.filter((c) => c.index >= from && c.index < to);
    own.forEach((c) => inTest.add(c.index));
    const describe = describes.filter((d) => d.index < from).pop();
    const isApiSpec = /(^|\/)tests\/api\//.test(file);
    tests.push({
      id: title.match(TEST_ID)?.[1],
      title,
      line: lineOf(from),
      tags,
      endpoints: [...new Set([...own.map((c) => c.key), ...(describe ? [describe.key] : [])])],
      subjects: describe ? [describe.key] : isApiSpec ? [...new Set(own.map((c) => c.key))] : [],
    });
  });
  const helperEndpoints = [...new Set(calls.filter((c) => !inTest.has(c.index)).map((c) => c.key))];
  return { file, tests, helperEndpoints };
}

/** Every *.spec.ts under the given repo-relative folders that exist. */
export function scanSpecs(rootDir: string, folders: string[]): ScannedFile[] {
  const out: ScannedFile[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith('.spec.ts')) {
        out.push(scanSpecSource(path.relative(rootDir, full).replace(/\\/g, '/'), fs.readFileSync(full, 'utf8')));
      }
    }
  };
  folders.forEach((f) => walk(path.join(rootDir, f)));
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

/** Highest number used for "<PREFIX>-<n>" IDs across the scanned files, e.g. ("USERS-API") -> 12. */
export function maxIdNumber(files: ScannedFile[], prefix: string): number {
  let max = 0;
  const re = new RegExp(`^${prefix.replace(/[-]/g, '\\-')}-(\\d+)$`);
  for (const f of files) for (const t of f.tests) {
    const n = t.id?.match(re)?.[1];
    if (n) max = Math.max(max, Number(n));
  }
  return max;
}
