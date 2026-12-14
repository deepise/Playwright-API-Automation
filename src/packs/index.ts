import project from '../../config/project.config';
import { bankingPack } from './banking';
import type { DomainPack } from './types';

/** Register new packs here (e.g. ecommerce, healthcare, insurance). */
const REGISTRY: Record<string, DomainPack> = {
  banking: bankingPack,
};

let cached: DomainPack[] | undefined;

export function activePacks(): DomainPack[] {
  if (cached) return cached;
  cached = project.packs.map((name) => {
    const p = REGISTRY[name];
    if (!p) throw new Error(`Unknown pack "${name}" in config/project.config.ts. Available: ${Object.keys(REGISTRY).join(', ')}`);
    return p;
  });
  return cached;
}

export type { DomainPack };
