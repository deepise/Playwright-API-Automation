import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import SwaggerParser from '@apidevtools/swagger-parser';
import type { OpenAPIV3, OpenAPIV3_1 } from 'openapi-types';

export type OpenApiDoc = OpenAPIV3.Document | OpenAPIV3_1.Document;

export const PATHS = {
  /** Freshly fetched live spec (never committed). */
  live: resolve('.cache/openapi/live.json'),
  liveMeta: resolve('.cache/openapi/live.meta.json'),
  /** Accepted baseline the suite is written against (committed; changes show up in PR diffs). */
  snapshot: resolve('contracts/openapi.snapshot.json'),
  /** Normalized, LLM-friendly view of the snapshot (committed). */
  index: resolve('contracts/endpoint-index.json'),
  liveIndex: resolve('.cache/openapi/endpoint-index.live.json'),
} as const;

export interface FetchMeta { url: string; fetchedAt: string; sha256: string; openapi: string; title: string; version: string }

/**
 * Fetch the live OpenAPI JSON. Uses global fetch (Node 20+) so it works outside Playwright.
 * Validates it is OpenAPI 3.x and writes it to .cache/openapi/live.json.
 */
export async function fetchLiveSpec(url: string, authHeader = process.env.OPENAPI_AUTH_HEADER): Promise<{ doc: OpenApiDoc; meta: FetchMeta }> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (authHeader) {
    const idx = authHeader.indexOf(':');
    if (idx > 0) headers[authHeader.slice(0, idx).trim()] = authHeader.slice(idx + 1).trim();
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Failed to fetch OpenAPI from ${url}: ${res.status} ${res.statusText}`);
  const text = await res.text();
  const doc = JSON.parse(text) as OpenApiDoc;
  if (!('openapi' in doc) || !String(doc.openapi).startsWith('3.')) {
    throw new Error(`Expected OpenAPI 3.x at ${url}, got ${(doc as { swagger?: string }).swagger ?? 'unknown'}`);
  }
  // Structural validation (throws with a precise message on invalid specs).
  await SwaggerParser.validate(structuredClone(doc) as never);

  const meta: FetchMeta = {
    url,
    fetchedAt: new Date().toISOString(),
    sha256: createHash('sha256').update(text).digest('hex'),
    openapi: String(doc.openapi),
    title: doc.info.title,
    version: doc.info.version,
  };
  await writeJson(PATHS.live, doc);
  await writeJson(PATHS.liveMeta, meta);
  return { doc, meta };
}

/** Fully dereferenced copy ($refs resolved) – what the indexer and validator consume. */
export async function dereference(doc: OpenApiDoc): Promise<OpenApiDoc> {
  return (await SwaggerParser.dereference(structuredClone(doc) as never)) as OpenApiDoc;
}

export async function readSpec(path: string): Promise<OpenApiDoc | undefined> {
  if (!existsSync(path)) return undefined;
  return JSON.parse(await readFile(path, 'utf8')) as OpenApiDoc;
}

/** Sync read used by the test-time validator (fixtures are sync-friendly). */
export function readSpecSync(path: string): OpenApiDoc | undefined {
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8')) as OpenApiDoc;
}

export async function writeJson(path: string, data: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
