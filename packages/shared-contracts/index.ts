import { z } from 'zod';

export const id = z.uuid();
export const namedResource = z.object({ name: z.string().trim().min(2).max(120) }).strict();
export const targetMetadata = namedResource.extend({ projectId: id, description: z.string().trim().max(1000).default('') });
export const targetUpdate = targetMetadata.omit({ projectId: true });
export type ModuleId = 'rag-assessment' | 'safe-harbor';
export interface ModuleContractV1 {
  contractVersion: 1;
  id: ModuleId;
  name: string;
  version: string | null;
  status: 'not-installed' | 'available' | 'unhealthy';
  enabled: boolean;
  capabilities: readonly string[];
  configurationRequirements: readonly string[];
  authorizedEntryPoints: readonly string[];
}
export interface ApiError { statusCode: number; message: string }

