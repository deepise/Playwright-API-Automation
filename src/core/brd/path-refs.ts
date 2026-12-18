/**
 * Finding API paths in BRD Markdown. Generic: works on any path style.
 *
 *   pathRefs(md)            path-like tokens ("/api/v1/x/{id}", "/x/me"), not URLs
 *   pathSegments(p)         segments without leading "api" / "v1", so "/x/me" == "/api/v1/x/me"
 *   segmentsMatch(a, b)     same length and every segment equal or a parameter
 */
const isParam = (s: string) => /^\{.+\}$/.test(s) || s.startsWith(':');

export const segmentEq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase() || isParam(a) || isParam(b);

export function pathSegments(p: string): string[] {
  const s = p.split('?')[0]!.split('/').filter(Boolean);
  while (s.length && /^(api|v\d+(\.\d+)?)$/i.test(s[0]!)) s.shift();
  return s;
}

export const segmentsMatch = (a: string[], b: string[]) => a.length === b.length && a.every((s, i) => segmentEq(s, b[i]!));

/** Markdown body without the YAML front matter fetch:brd writes. */
export const brdBody = (markdown: string) => markdown.replace(/^---[\s\S]*?\n---\n/, '');

export function pathRefs(markdown: string): string[] {
  const out: string[] = [];
  for (const m of brdBody(markdown).matchAll(/(?<![\w.:/])\/[A-Za-z][\w\-.{}:]*(?:\/[\w\-.{}:]+)*/g)) {
    out.push(m[0].replace(/[.,:;]+$/, ''));
  }
  return out;
}
