import APP_CONFIG from '@/config/app';
import { get, post, del } from './http/client';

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

export {
  analyzeStepContext,
  followupContext,
  checkRestricted,
  listCloudBackups,
  createCloudBackup,
  getCloudBackup,
  deleteCloudBackup
};
