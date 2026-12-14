import { request as pwRequest, type APIRequestContext } from '@playwright/test';
import { secret, type EnvironmentConfig } from '../../../config';
import { log } from '../logger';

export type AuthMode =
  | { kind: 'none' }
  | { kind: 'client' }                       // OAuth2 client-credentials
  | { kind: 'user'; persona: string }        // OAuth2 user token for a named persona
  | { kind: 'apiKey'; value?: string }        // static API key (value overrides env, e.g. for invalid-key tests)
  | { kind: 'raw'; token: string };          // explicit token (for auth-failure tests)

interface CachedToken { accessToken: string; expiresAt: number }

/**
 * Worker-scoped token cache. Tokens are fetched lazily and refreshed
 * `refreshSkewSeconds` before expiry. One instance per Playwright worker.
 */
export class TokenProvider {
  private cache = new Map<string, CachedToken>();
  private inflight = new Map<string, Promise<string>>();
  private ctx?: APIRequestContext;

  constructor(private readonly env: EnvironmentConfig) {}

  async header(mode: AuthMode): Promise<Record<string, string>> {
    switch (mode.kind) {
      case 'none': return {};
      case 'raw': return { Authorization: `Bearer ${mode.token}` };
      case 'client': return { Authorization: `Bearer ${await this.get('client')}` };
      case 'user': return { Authorization: `Bearer ${await this.get(`user:${mode.persona}`)}` };
      case 'apiKey': {
        const k = this.env.auth.apiKey;
        if (!k) throw new Error('AuthMode apiKey used but env.auth.apiKey is not configured');
        return { [k.headerName]: mode.value ?? secret(k.valueEnv) };
      }
    }
  }

  /** Drop a cached token, e.g. after a 401 caused by server-side revocation. */
  invalidate(mode: AuthMode): void {
    if (mode.kind === 'client') this.cache.delete('client');
    if (mode.kind === 'user') this.cache.delete(`user:${mode.persona}`);
  }

  async dispose(): Promise<void> { await this.ctx?.dispose(); }

  private async get(key: string): Promise<string> {
    const hit = this.cache.get(key);
    if (hit && hit.expiresAt - this.env.auth.refreshSkewSeconds * 1000 > Date.now()) return hit.accessToken;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const p = this.fetchToken(key).finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  private async fetchToken(key: string): Promise<string> {
    this.ctx ??= await pwRequest.newContext({ timeout: this.env.http.timeoutMs });
    const a = this.env.auth;
    if (!a.tokenUrl) throw new Error('OAuth token requested but env.auth.tokenUrl is not configured');
    const form: Record<string, string> = {};

    if (key === 'client') {
      if (!a.clientCredentials) throw new Error('AuthMode client used but env.auth.clientCredentials is not configured');
      form.grant_type = 'client_credentials';
      form.client_id = secret(a.clientCredentials.clientIdEnv);
      form.client_secret = secret(a.clientCredentials.clientSecretEnv);
      if (a.clientCredentials.scope) form.scope = a.clientCredentials.scope;
      if (a.clientCredentials.audience) form.audience = a.clientCredentials.audience;
    } else {
      const persona = key.slice('user:'.length);
      if (!a.userTokens) throw new Error('AuthMode user used but env.auth.userTokens is not configured');
      const p = a.userTokens.personas[persona];
      if (!p) throw new Error(`Unknown persona "${persona}". Defined: ${Object.keys(a.userTokens.personas).join(', ')}`);
      if (a.userTokens.grant !== 'password') {
        throw new Error(`User grant "${a.userTokens.grant}" not implemented yet – add a strategy in token-provider.ts`);
      }
      form.grant_type = 'password';
      form.client_id = secret(a.userTokens.clientIdEnv);
      if (a.userTokens.clientSecretEnv) form.client_secret = secret(a.userTokens.clientSecretEnv);
      form.username = secret(p.usernameEnv);
      form.password = secret(p.passwordEnv);
      if (a.userTokens.scope) form.scope = a.userTokens.scope;
    }

    const res = await this.ctx.post(a.tokenUrl, { form });
    if (!res.ok()) {
      throw new Error(`Token request for "${key}" failed: ${res.status()} ${await res.text()}`);
    }
    const body = (await res.json()) as { access_token: string; expires_in?: number };
    const expiresAt = Date.now() + (body.expires_in ?? 300) * 1000;
    this.cache.set(key, { accessToken: body.access_token, expiresAt });
    log.debug('token acquired', { key, expiresInSec: body.expires_in });
    return body.access_token;
  }
}
