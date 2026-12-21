/**
 * Minimal Jira REST client: find an open issue by label, create an issue, add a comment.
 * Works with Jira Cloud (email + API token) and Data Center (bearer PAT). Descriptions use Jira
 * wiki markup (REST v2). Errors name the status and Jira's message, never the credentials. Generic.
 */
export interface JiraConfig {
  baseUrl: string;
  authHeader: string;
  projectKey: string;
}

export interface NewIssue {
  summary: string;
  description: string;
  issueType: string;
  labels: string[];
}

export interface FoundIssue {
  key: string;
  url: string;
  summary: string;
  status: string;
  /** new | indeterminate | done */
  statusCategory: string;
  resolution?: string;
  labels: string[];
  created: string;
  updated: string;
  assignee?: string;
  priority?: string;
  issueType: string;
}

export class JiraClient {
  constructor(private readonly cfg: JiraConfig) {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.cfg.baseUrl}${path}`, {
      method,
      headers: { Authorization: this.cfg.authHeader, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    if (!res.ok) {
      let detail = text.slice(0, 300);
      try {
        const j = JSON.parse(text) as { errorMessages?: string[]; errors?: Record<string, string> };
        detail = [...(j.errorMessages ?? []), ...Object.entries(j.errors ?? {}).map(([k, v]) => `${k}: ${v}`)].join('; ') || detail;
      } catch { /* not JSON */ }
      const err = new Error(`Jira ${method} ${path.split('?')[0]} -> ${res.status}: ${detail}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      // A web page instead of JSON: the URL is not the Jira site root (a board / project / /wiki URL).
      throw new Error(
        `Jira ${method} ${path.split('?')[0]} -> ${res.status}: got a web page, not JSON, from ${this.cfg.baseUrl}. ` +
          'JIRA_BASE_URL must be the site root, e.g. https://your-site.atlassian.net (no /wiki, /jira or board path). ' +
          'Check with: npm run jira:raise -- --check',
      );
    }
  }

  /** Who we are logged in as, and the project with its issue types: to check the settings. */
  async check(): Promise<{ user: string; project: string; issueTypes: string[] }> {
    const me = await this.call<{ displayName?: string; emailAddress?: string }>('GET', '/rest/api/2/myself');
    const p = await this.call<{ key: string; name: string; issueTypes?: Array<{ name: string; subtask?: boolean }> }>('GET', `/rest/api/2/project/${encodeURIComponent(this.cfg.projectKey)}`);
    return {
      user: me.displayName ?? '(unknown)',
      project: `${p.key} (${p.name})`,
      issueTypes: (p.issueTypes ?? []).filter((t) => !t.subtask).map((t) => t.name),
    };
  }

  /** The newest unresolved issue of the project carrying this label, if any. */
  async findOpenByLabel(label: string): Promise<{ key: string; status: string } | undefined> {
    const jql = `project = "${this.cfg.projectKey}" AND labels = "${label}" AND resolution = Unresolved ORDER BY created DESC`;
    type Found = { issues?: Array<{ key: string; fields?: { status?: { name?: string } } }> };
    let found: Found;
    try {
      // Jira Cloud's current search endpoint.
      found = await this.call<Found>('GET', `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=status&maxResults=1`);
    } catch (e) {
      if ((e as { status?: number }).status !== 404) throw e;
      // Data Center / Server.
      found = await this.call<Found>('GET', `/rest/api/2/search?jql=${encodeURIComponent(jql)}&fields=status&maxResults=1`);
    }
    const issue = found.issues?.[0];
    return issue ? { key: issue.key, status: issue.fields?.status?.name ?? '' } : undefined;
  }

  /** All issues matching the JQL (paged), with the fields the bug list needs. Read-only. */
  async search(jql: string, max = 1000): Promise<FoundIssue[]> {
    const fields = 'summary,status,labels,created,updated,resolution,assignee,priority,issuetype';
    type Raw = { key: string; fields?: Record<string, any> };
    type Page = { issues?: Raw[]; nextPageToken?: string; isLast?: boolean; total?: number; startAt?: number };
    const out: Raw[] = [];
    let cloud = true;
    let token: string | undefined;
    while (out.length < max) {
      const size = Math.min(100, max - out.length);
      let page: Page;
      if (cloud) {
        try {
          page = await this.call<Page>('GET', `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${fields}&maxResults=${size}${token ? `&nextPageToken=${encodeURIComponent(token)}` : ''}`);
        } catch (e) {
          if ((e as { status?: number }).status !== 404 || out.length) throw e;
          cloud = false; // Data Center / Server
          continue;
        }
        out.push(...(page.issues ?? []));
        token = page.nextPageToken;
        if (!token || page.isLast || !page.issues?.length) break;
      } else {
        page = await this.call<Page>('GET', `/rest/api/2/search?jql=${encodeURIComponent(jql)}&fields=${fields}&maxResults=${size}&startAt=${out.length}`);
        out.push(...(page.issues ?? []));
        if (!page.issues?.length || out.length >= (page.total ?? 0)) break;
      }
    }
    return out.map(({ key, fields: f = {} }) => ({
      key,
      url: this.browseUrl(key),
      summary: String(f.summary ?? ''),
      status: String(f.status?.name ?? ''),
      statusCategory: String(f.status?.statusCategory?.key ?? ''),
      resolution: f.resolution?.name ? String(f.resolution.name) : undefined,
      labels: Array.isArray(f.labels) ? f.labels.map(String) : [],
      created: String(f.created ?? ''),
      updated: String(f.updated ?? ''),
      assignee: f.assignee?.displayName ? String(f.assignee.displayName) : undefined,
      priority: f.priority?.name ? String(f.priority.name) : undefined,
      issueType: String(f.issuetype?.name ?? ''),
    }));
  }

  get projectKey(): string {
    return this.cfg.projectKey;
  }

  async createIssue(issue: NewIssue): Promise<{ key: string; url: string }> {
    const created = await this.call<{ key: string }>('POST', '/rest/api/2/issue', {
      fields: {
        project: { key: this.cfg.projectKey },
        issuetype: { name: issue.issueType },
        summary: issue.summary.slice(0, 250),
        description: issue.description,
        labels: issue.labels,
      },
    });
    return { key: created.key, url: this.browseUrl(created.key) };
  }

  async addComment(key: string, body: string): Promise<void> {
    await this.call('POST', `/rest/api/2/issue/${encodeURIComponent(key)}/comment`, { body });
  }

  browseUrl(key: string): string {
    return `${this.cfg.baseUrl}/browse/${key}`;
  }
}
