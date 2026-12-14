import { z } from 'zod';
import type { EnvironmentConfig } from '../../../config';

/** Typed view of env.packSettings.banking (config/environments/<env>.ts). */
const BankingSettings = z.object({
  /** Default currency for synthetic money movements. */
  currency: z.string().length(3),
  /** Hard ceiling on any single money movement created by tests (minor units). */
  maxTransferMinorUnits: z.number().int().positive(),
});
export type BankingSettings = z.infer<typeof BankingSettings>;

export function bankingSettings(env: EnvironmentConfig): BankingSettings {
  return BankingSettings.parse(env.packSettings.banking ?? {});
}
