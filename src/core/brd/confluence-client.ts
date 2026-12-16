/** Confluence REST v1 client: just what fetch:brd needs. Works with Cloud (/wiki) and Data Center. */
import { httpGet } from '../net/http';

export interface PageMeta {
  id: string;
  title: string;
  type: string;
  version: number;
  lastModified?: string;
  spaceKey?: string;
  url: string;
}
export interface PageWithBody extends PageMeta {
  storage: string;
}

interface RawContent {
  id: string;
  type: string;
  title: string;
  version?: { number: number; when?: string };
  space?: { key: string };
  body?: { storage?: { value: string } };
  _links?: { webui?: string; base?: string };
}
interface RawList {
  results: RawContent[];
  _links?: { next?: string; base?: string };
}

export class ConfluenceClient {
  constructor(private readonly baseUrl: string, private readonly authHeader: string) {}

  private async get<T>(pathAndQuery: string): Promise<T> {
    const { text } = await httpGet(`${this.baseUrl}${pathAndQuery}`, {
      headers: { Authorization: this.authHeader, Accept: 'application/json' },
    });
    return JSON.parse(text) as T;
  }

  private toMeta(r: RawContent, base?: string): PageMeta {
    return {
      id: String(r.id),
      title: r.title,
      type: r.type,
      version: r.version?.number ?? 0,
      lastModified: r.version?.when,
      spaceKey: r.space?.key,
      url: r._links?.webui ? `${r._links.base ?? base ?? this.baseUrl}${r._links.webui}` : '',
    };
  }

  /** Metadata only (cheap): used to decide whether the body must be re-pulled. */
  async getPageMeta(id: string): Promise<PageMeta> {
    const r = await this.get<RawContent>(`/rest/api/content/${encodeURIComponent(id)}?expand=version,space`);
    return this.toMeta(r);
  }

  async getPageWithBody(id: string): Promise<PageWithBody> {
    const r = await this.get<RawContent>(`/rest/api/content/${encodeURIComponent(id)}?expand=body.storage,version,space`);
    return { ...this.toMeta(r), storage: r.body?.storage?.value ?? '' };
  }

  /** Direct child pages in Confluence order, following pagination. */
  async getChildPages(id: string): Promise<PageMeta[]> {
    const out: PageMeta[] = [];
    let next: string | undefined = `/rest/api/content/${encodeURIComponent(id)}/child/page?limit=100&expand=version,space`;
    while (next) {
      const page: RawList = await this.get<RawList>(next);
      out.push(...page.results.map((r) => this.toMeta(r, page._links?.base)));
      // _links.next is relative to the context path (/wiki on Cloud), same as baseUrl.
      next = page._links?.next?.replace(/^\/wiki(?=\/rest\/)/, '');
    }
    return out;
  }
}
