/**
 * Confluence "storage format" (XHTML + ac:/ri: macros) -> clean Markdown for prompts.
 * Keeps requirement content (text, tables, lists, code, panels, statuses, task lists);
 * drops layout and navigation macros (toc, children, attachments ...).
 */
import TurndownService from 'turndown';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fix storage-format constructs that an HTML parser would mangle. */
function preprocess(storage: string): string {
  return (
    storage
      // Code bodies: CDATA would be parsed as a comment (lost). Wrap in <pre> so whitespace survives.
      .replace(/<ac:plain-text-body>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/ac:plain-text-body>/g, (_m, code: string) => `<ac:plain-text-body><pre>${escapeHtml(code)}</pre></ac:plain-text-body>`)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_m, t: string) => escapeHtml(t))
      // HTML ignores "/>" on unknown elements, which would swallow following siblings.
      .replace(/<((?:ac|ri):[\w-]+)([^<>]*?)\s*\/>/g, '<$1$2></$1>')
  );
}

const name = (n: Node) => n.nodeName.toLowerCase();
const attr = (n: Node, a: string) => (n as Element).getAttribute?.(a) ?? '';
const childrenNamed = (n: Node, tag: string) => Array.from(n.childNodes).filter((c) => name(c) === tag);
const macroParam = (n: Node, param: string) =>
  childrenNamed(n, 'ac:parameter').find((p) => attr(p, 'ac:name') === param)?.textContent?.trim() ?? '';
const findDesc = (n: Node, tag: string): Node | undefined => {
  for (const c of Array.from(n.childNodes)) {
    if (name(c) === tag) return c;
    const d = findDesc(c, tag);
    if (d) return d;
  }
  return undefined;
};
const block = (s: string) => `\n\n${s.trim()}\n\n`;
const quote = (s: string) => s.trim().split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');

const PANEL_LABELS: Record<string, string> = { info: 'Info', note: 'Note', warning: 'Warning', tip: 'Tip', panel: '', 'section-panel': '' };
const DROP_MACROS = new Set(['toc', 'children', 'pagetree', 'recently-updated', 'attachments', 'contributors', 'anchor', 'livesearch', 'create-from-template', 'profile', 'gallery']);

export function storageToMarkdown(storage: string): string {
  // Turndown treats text-less elements as "blank" and skips their rules; links, images and
  // parameter-only macros are text-less, so blank nodes are routed to these rules too.
  const blankAware = new Map<string, (content: string, n: Node) => string>();
  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    blankReplacement: (content, n) => {
      const rule = blankAware.get(name(n));
      // Padded: turndown drops the whitespace flanking blank nodes.
      if (rule) return ` ${rule(content, n).trim()} `;
      return (n as unknown as { isBlock?: boolean }).isBlock ? '\n\n' : '';
    },
  });
  const register = (tags: string[], fn: (content: string, n: Node) => string) => {
    tags.forEach((t) => blankAware.set(t, fn));
    return fn;
  };

  td.addRule('macro', {
    filter: (n) => name(n) === 'ac:structured-macro' || name(n) === 'ac:macro',
    replacement: register(['ac:structured-macro', 'ac:macro'], (content, n) => {
      const macro = attr(n, 'ac:name');
      if (macro === 'code' || macro === 'noformat') {
        const code = findDesc(n, 'pre')?.textContent ?? '';
        return block('```' + macroParam(n, 'language') + '\n' + code.replace(/\n+$/, '') + '\n```');
      }
      if (macro in PANEL_LABELS) {
        const label = PANEL_LABELS[macro] || macroParam(n, 'title');
        const title = macroParam(n, 'title');
        const head = label ? `**${label}${title && title !== label ? `: ${title}` : ''}**\n\n` : title ? `**${title}**\n\n` : '';
        return block(quote(head + content.trim()));
      }
      if (macro === 'expand') return block(`**${macroParam(n, 'title') || 'Details'}**\n\n${content.trim()}`);
      if (macro === 'status') return ` [STATUS: ${macroParam(n, 'title') || macroParam(n, 'colour')}] `;
      if (macro === 'jira') return ` [JIRA: ${macroParam(n, 'key') || 'issue list'}] `;
      if (macro === 'include' || macro === 'excerpt-include') {
        const page = findDesc(n, 'ri:page');
        return block(`[included page: ${page ? attr(page, 'ri:content-title') : 'unknown'}]`);
      }
      if (DROP_MACROS.has(macro)) return '';
      // excerpt, details (page properties), column, section, unknown: keep body content.
      return content.trim() ? block(content) : macro ? ` [macro: ${macro}] ` : '';
    }),
  });
  td.addRule('macroParam', { filter: (n) => name(n) === 'ac:parameter', replacement: () => '' });
  td.addRule('richBody', { filter: (n) => name(n) === 'ac:rich-text-body', replacement: (c) => block(c) });

  td.addRule('link', {
    filter: (n) => name(n) === 'ac:link',
    replacement: register(['ac:link'], (content, n) => {
      const body = (findDesc(n, 'ac:link-body') ?? findDesc(n, 'ac:plain-text-link-body'))?.textContent?.trim();
      const page = findDesc(n, 'ri:page');
      const att = findDesc(n, 'ri:attachment');
      const url = findDesc(n, 'ri:url');
      if (findDesc(n, 'ri:user')) return '@user';
      if (url) return `[${body || attr(url, 'ri:value')}](${attr(url, 'ri:value')})`;
      if (att) return `[attachment: ${body || attr(att, 'ri:filename')}]`;
      if (page) return body ? `${body} [[${attr(page, 'ri:content-title')}]]` : `[[${attr(page, 'ri:content-title')}]]`;
      const anchor = attr(n, 'ac:anchor');
      return body || (anchor ? `#${anchor}` : content);
    }),
  });
  td.addRule('image', {
    filter: (n) => name(n) === 'ac:image',
    replacement: register(['ac:image'], (_c, n) => {
      const att = findDesc(n, 'ri:attachment');
      const url = findDesc(n, 'ri:url');
      return ` [image: ${att ? attr(att, 'ri:filename') : url ? attr(url, 'ri:value') : 'embedded'}] `;
    }),
  });
  td.addRule('task', {
    filter: (n) => name(n) === 'ac:task',
    replacement: (_c, n) => {
      const done = findDesc(n, 'ac:task-status')?.textContent?.trim() === 'complete';
      const bodyNode = findDesc(n, 'ac:task-body');
      const body = bodyNode ? td.turndown((bodyNode as Element).innerHTML ?? '').replace(/\n+/g, ' ') : '';
      return `\n- [${done ? 'x' : ' '}] ${body.trim()}`;
    },
  });
  td.addRule('taskList', { filter: (n) => name(n) === 'ac:task-list', replacement: (c) => block(c) });
  td.addRule('layoutCell', { filter: (n) => ['ac:layout-cell', 'ac:layout-section', 'ac:layout'].includes(name(n)), replacement: (c) => block(c) });
  td.addRule('dropInline', {
    filter: (n) => ['ac:emoticon', 'ac:placeholder', 'ac:task-id', 'ac:task-status', 'colgroup'].includes(name(n)),
    replacement: () => '',
  });
  td.addRule('time', { filter: 'time' as keyof HTMLElementTagNameMap, replacement: (c, n) => attr(n, 'datetime') || c });

  // Every table -> GFM table. First row is the header (Confluence often uses <th> inside tbody).
  td.addRule('table', {
    filter: 'table',
    replacement: (_c, n) => {
      const rows: Node[] = [];
      for (const child of Array.from(n.childNodes)) {
        if (name(child) === 'tr') rows.push(child);
        else if (['thead', 'tbody', 'tfoot'].includes(name(child))) rows.push(...childrenNamed(child, 'tr'));
      }
      const grid = rows.map((r) =>
        Array.from(r.childNodes)
          .filter((c) => ['td', 'th'].includes(name(c)))
          .flatMap((cell) => {
            const md = td
              .turndown((cell as Element).innerHTML ?? '')
              .trim()
              .replace(/\|/g, '\\|')
              .replace(/\n+/g, '<br>');
            const span = Number(attr(cell, 'colspan')) || 1;
            return [md, ...Array<string>(span - 1).fill('')];
          }),
      );
      if (!grid.length) return '';
      const width = Math.max(...grid.map((r) => r.length));
      const line = (r: string[]) => `| ${[...r, ...Array<string>(width - r.length).fill('')].join(' | ')} |`;
      return block([line(grid[0]!), `|${' --- |'.repeat(width)}`, ...grid.slice(1).map(line)].join('\n'));
    },
  });

  return td
    .turndown(preprocess(storage))
    .replace(/^(\s*)([-*]|\d+\.)\s{2,}(?=\S)/gm, '$1$2 ') // "-   item" -> "- item" (nesting indent is unaffected)
    .replace(/<br>([-*]|\d+\.)\s{2,}/g, '<br>$1 ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
