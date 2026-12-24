import APP_CONFIG from '@/config/app';
import { get, post, put, del } from './http/client';

export interface LlmProfileItem {
  publicId?: string;
  name: string;
  source?: string;
  baseUrl?: string | null;
  model?: string | null;
  apiKeyMasked?: string;
  maxTokens?: number | null;
  temperature?: number | null;
  active?: boolean;
}

export interface ComputeProfileItem {
  publicId?: string;
  name: string;
  baseUrl: string;
  apiKeyMasked?: string;
  protocolVersion?: string;
  active?: boolean;
  lastTestAt?: string | null;
  lastTestOk?: boolean | null;
}

export interface LlmAnalyzeResult {
  module: string;
  title?: string;
  text: string;
  model?: string;
  source?: string;
}

export interface RestrictedCheckResult {
  blocked: boolean;
  matches: Array<{ key: string; name: string; category: string; matchedBy: string }>;
}

export interface CloudBackupItem {
  publicId: string;
  deviceName?: string;
  note?: string;
  sizeBytes: number;
  sha256?: string;
  encrypted: boolean;
  createdAt?: string;
}

export interface CloudBackupDetail extends CloudBackupItem {
  content: string;
}

export interface ShareCreated {
  publicId: string;
  token: string;
  url: string;
  expiresAt?: string | null;
}

export interface PublicShareData {
  publicId: string;
  ownerType: string;
  expiresAt?: string | null;
  viewCount: number;
  content: {
    formatVersion?: string;
    sharedAt?: string;
    project?: { name?: string; targetName?: string; targetSmiles?: string; targetCas?: string } | null;
    route?: { name?: string; description?: string } | null;
    steps?: Array<{
      stepIndex?: number;
      productName?: string;
      productSmiles?: string;
      conditionsJson?: Record<string, unknown> | null;
      reactantsJson?: Array<Record<string, unknown>>;
      experiments?: Array<{ title?: string; observations?: string }>;
      analyses?: Array<{ module?: string; title?: string; text?: string }>;
    }>;
  };
}

export interface StructureParseResult {
  ok: boolean;
  error?: string;
  kind?: string;
  smiles?: string;
  canonical_smiles?: string;
  formula?: string;
  molecular_weight?: number;
  n_atoms?: number;
}

export interface OcrResult {
  ok: boolean;
  text?: string;
  lines?: string[];
  error?: string;
}

export interface JobRecord {
  publicId: string;
  kind: string;
  status: string;
  progressJson?: { phase?: string; percent?: number; elapsed_s?: number } | null;
  resultJson?: {
    model?: string;
    reactions?: Array<{
      reaction?: string;
      reactants?: string[];
      product?: string;
      probability?: number;
    }>;
    routes?: Array<Record<string, unknown>>;
  } | null;
  errorCode?: string;
  errorText?: string;
  createdAt?: string;
}

function createShare(payload: {
  ownerType?: string;
  expiresInDays?: number;
  content: Record<string, unknown>;
}): Promise<ShareCreated> {
  return post<ShareCreated>(`${APP_CONFIG.apiPrefix}/shares`, payload);
}

function getPublicShare(token: string): Promise<PublicShareData> {
  return get<PublicShareData>(`${APP_CONFIG.apiPrefix}/shares/public/${token}`);
}

function parseStructure(text: string, format?: string): Promise<StructureParseResult> {
  return post<StructureParseResult>(`${APP_CONFIG.apiPrefix}/chem/parse`, { text, format });
}

function depictStructure(smiles: string, format = 'svg'): Promise<{ ok: boolean; format?: string; data?: string; error?: string }> {
  return post<{ ok: boolean; format?: string; data?: string; error?: string }>(`${APP_CONFIG.apiPrefix}/chem/depict`, {
    smiles,
    format
  });
}

function submitJob(payload: { kind: 'predict' | 'search'; smiles: string; num_results?: number; [key: string]: unknown }): Promise<JobRecord> {
  return post<JobRecord>(`${APP_CONFIG.apiPrefix}/jobs`, payload);
}

function getJob(publicId: string): Promise<JobRecord> {
  return get<JobRecord>(`${APP_CONFIG.apiPrefix}/jobs/${publicId}`);
}

function cancelJob(publicId: string): Promise<JobRecord> {
  return post<JobRecord>(`${APP_CONFIG.apiPrefix}/jobs/${publicId}/cancel`, {});
}

function analyzeStepContext(payload: {
  module: string;
  context: Record<string, unknown>;
  previousText?: string;
}): Promise<LlmAnalyzeResult> {
  return post<LlmAnalyzeResult>(`${APP_CONFIG.apiPrefix}/llm/analyze-context`, payload);
}

function followupContext(payload: {
  module: string;
  question: string;
  context: Record<string, unknown>;
  previousText?: string;
}): Promise<LlmAnalyzeResult> {
  return post<LlmAnalyzeResult>(`${APP_CONFIG.apiPrefix}/llm/followup-context`, payload);
}

function checkRestricted(payload: Record<string, unknown>): Promise<RestrictedCheckResult> {
  return post<RestrictedCheckResult>(`${APP_CONFIG.apiPrefix}/chem/restricted-check`, payload);
}

function listCloudBackups(): Promise<{ items: CloudBackupItem[]; total: number }> {
  return get<{ items: CloudBackupItem[]; total: number }>(`${APP_CONFIG.apiPrefix}/backups`);
}

function createCloudBackup(payload: {
  content: string;
  deviceName?: string;
  note?: string;
  encrypted?: boolean;
}): Promise<CloudBackupDetail> {
  return post<CloudBackupDetail>(`${APP_CONFIG.apiPrefix}/backups`, payload);
}

function getCloudBackup(publicId: string): Promise<CloudBackupDetail> {
  return get<CloudBackupDetail>(`${APP_CONFIG.apiPrefix}/backups/${publicId}`);
}

function deleteCloudBackup(publicId: string): Promise<{ deleted: boolean }> {
  return del<{ deleted: boolean }>(`${APP_CONFIG.apiPrefix}/backups/${publicId}`);
}

async function ocrImage(file: File): Promise<OcrResult> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${APP_CONFIG.apiPrefix}/chem/ocr`, {
    method: 'POST',
    credentials: 'include',
    body: form
  });
  let payload: { code?: number; message?: string; data?: OcrResult } | null;
  try {
    payload = (await res.json()) as { code?: number; message?: string; data?: OcrResult };
  } catch {
    payload = null;
  }
  if (!res.ok || payload?.code !== 200 || !payload?.data) {
    throw new Error(payload?.message || `HTTP ${res.status}`);
  }
  return payload.data;
}

function listLlmProfiles(): Promise<{ items: LlmProfileItem[] }> {
  return get<{ items: LlmProfileItem[] }>(`${APP_CONFIG.apiPrefix}/llm/profiles`);
}

function saveLlmProfile(payload: Record<string, unknown>): Promise<LlmProfileItem> {
  return put<LlmProfileItem>(`${APP_CONFIG.apiPrefix}/llm/profiles`, payload);
}

function activateLlmProfile(publicId: string): Promise<LlmProfileItem> {
  return post<LlmProfileItem>(`${APP_CONFIG.apiPrefix}/llm/profiles/${publicId}/active`, {});
}

function deleteLlmProfile(publicId: string): Promise<{ deleted: boolean }> {
  return del<{ deleted: boolean }>(`${APP_CONFIG.apiPrefix}/llm/profiles/${publicId}`);
}

function listComputeProfiles(): Promise<{ items: ComputeProfileItem[] }> {
  return get<{ items: ComputeProfileItem[] }>(`${APP_CONFIG.apiPrefix}/compute-profiles`);
}

function saveComputeProfile(payload: Record<string, unknown>): Promise<ComputeProfileItem> {
  return put<ComputeProfileItem>(`${APP_CONFIG.apiPrefix}/compute-profiles`, payload);
}

function activateComputeProfile(publicId: string): Promise<ComputeProfileItem> {
  return post<ComputeProfileItem>(`${APP_CONFIG.apiPrefix}/compute-profiles/${publicId}/active`, {});
}

function deleteComputeProfile(publicId: string): Promise<{ deleted: boolean }> {
  return del<{ deleted: boolean }>(`${APP_CONFIG.apiPrefix}/compute-profiles/${publicId}`);
}

export {
  listLlmProfiles,
  saveLlmProfile,
  activateLlmProfile,
  deleteLlmProfile,
  listComputeProfiles,
  saveComputeProfile,
  activateComputeProfile,
  deleteComputeProfile,
  analyzeStepContext,
  followupContext,
  checkRestricted,
  listCloudBackups,
  createCloudBackup,
  getCloudBackup,
  deleteCloudBackup,
  submitJob,
  getJob,
  cancelJob,
  ocrImage,
  createShare,
  getPublicShare,
  parseStructure,
  depictStructure
};
