/**
 * Confluence REST client: just what fetch:brd needs.
 * Cloud: REST v2 (/api/v2/pages/...). Atlassian removed the v1 content endpoints there (HTTP 410 Gone).
 * Data Center has no v2: on a 404 from the first v2 call the client switches to v1 (/rest/api/content/...).
 */
import { HttpError, httpGet } from '../net/http';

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

// --- v2 (Cloud) shapes ---
interface V2Page {
  id: string;
  title: string;
  spaceId?: string;
  version?: { number: number; createdAt?: string };
  body?: { storage?: { value: string } };
  _links?: { webui?: string; base?: string };
}
interface V2List<T> {
  results: T[];
  _links?: { next?: string; base?: string };
}

// --- v1 (Data Center) shapes ---
interface V1Content {
  id: string;
  type: string;
  title: string;
  version?: { number: number; when?: string };
  space?: { key: string };
  body?: { storage?: { value: string } };
  _links?: { webui?: string; base?: string };
}

type Api = 'v2' | 'v1';

export class ConfluenceClient {
  private api: Api | undefined;
  private readonly spaceKeys = new Map<string, string | undefined>();

  constructor(private readonly baseUrl: string, private readonly authHeader: string) {}

  private async get<T>(pathAndQuery: string): Promise<T> {
    const { text } = await httpGet(`${this.baseUrl}${pathAndQuery}`, {
      headers: { Authorization: this.authHeader, Accept: 'application/json' },
    });
    return JSON.parse(text) as T;
  }

  /** `next` links are relative to the site (/wiki/... on Cloud); baseUrl already ends with the context path. */
  private relative(next: string | undefined): string | undefined {
    return next?.replace(/^\/wiki(?=\/(?:api|rest)\/)/, '');
  }

  /** Runs the v2 call; on the first call only, a 404 means "no v2 here" (Data Center) and switches to v1. */
  private async pick<T>(v2: () => Promise<T>, v1: () => Promise<T>): Promise<T> {
    if (this.api === 'v1') return v1();
    if (this.api === 'v2') return v2();
    try {
      const r = await v2();
      this.api = 'v2';
      return r;
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) {
        this.api = 'v1';
        return v1();
      }
      throw e;
    }
  }

  // ---------- v2 ----------

  private async spaceKey(spaceId: string | undefined): Promise<string | undefined> {
    if (!spaceId) return undefined;
    if (!this.spaceKeys.has(spaceId)) {
      try {
        const s = await this.get<{ key?: string }>(`/api/v2/spaces/${encodeURIComponent(spaceId)}`);
        this.spaceKeys.set(spaceId, s.key);
      } catch {
        this.spaceKeys.set(spaceId, undefined); // the key is informational only
      }
    }
    return this.spaceKeys.get(spaceId);
  }

  private async v2Meta(r: V2Page): Promise<PageMeta> {
    return {
      id: String(r.id),
      title: r.title,
      type: 'page',
      version: r.version?.number ?? 0,
      lastModified: r.version?.createdAt,
      spaceKey: await this.spaceKey(r.spaceId),
      url: r._links?.webui ? `${r._links.base ?? this.baseUrl}${r._links.webui}` : '',
    };
  }

  private v2Page(id: string, body: boolean): Promise<V2Page> {
    return this.get<V2Page>(`/api/v2/pages/${encodeURIComponent(id)}${body ? '?body-format=storage' : ''}`);
  }

  private async v2Children(id: string): Promise<PageMeta[]> {
    const ids: string[] = [];
    let next: string | undefined = `/api/v2/pages/${encodeURIComponent(id)}/children?limit=250`;
    while (next) {
      const page: V2List<{ id: string }> = await this.get<V2List<{ id: string }>>(next);
      ids.push(...page.results.map((r) => String(r.id)));
      next = this.relative(page._links?.next);
    }
    // The children list carries no version: read each child's metadata (kept in Confluence order).
    const out: PageMeta[] = [];
    for (const childId of ids) out.push(await this.v2Meta(await this.v2Page(childId, false)));
    return out;
  }

  // ---------- v1 ----------

  private v1Meta(r: V1Content, base?: string): PageMeta {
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

  private async v1Children(id: string): Promise<PageMeta[]> {
    const out: PageMeta[] = [];
    let next: string | undefined = `/rest/api/content/${encodeURIComponent(id)}/child/page?limit=100&expand=version,space`;
    while (next) {
      const page: V2List<V1Content> = await this.get<V2List<V1Content>>(next);
      out.push(...page.results.map((r) => this.v1Meta(r, page._links?.base)));
      next = this.relative(page._links?.next);
    }
    return out;
  }

  // ---------- public ----------

  /** Metadata only (cheap): used to decide whether the body must be re-pulled. */
  getPageMeta(id: string): Promise<PageMeta> {
    return this.pick(
      async () => this.v2Meta(await this.v2Page(id, false)),
      async () => this.v1Meta(await this.get<V1Content>(`/rest/api/content/${encodeURIComponent(id)}?expand=version,space`)),
    );
  }

  getPageWithBody(id: string): Promise<PageWithBody> {
    return this.pick(
      async () => {
        const r = await this.v2Page(id, true);
        return { ...(await this.v2Meta(r)), storage: r.body?.storage?.value ?? '' };
      },
      async () => {
        const r = await this.get<V1Content>(`/rest/api/content/${encodeURIComponent(id)}?expand=body.storage,version,space`);
        return { ...this.v1Meta(r), storage: r.body?.storage?.value ?? '' };
      },
    );
  }

  /** Direct child pages in Confluence order, following pagination. */
  getChildPages(id: string): Promise<PageMeta[]> {
    return this.pick(() => this.v2Children(id), () => this.v1Children(id));
  }
}
