import APP_CONFIG from '@/config/app';
import { activeModelProfile, modelSettings, type ModelProfile } from '@/local/model-settings';
import { get, post, put, patch, del } from './http/client';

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

export interface ProviderNode {
  publicId: string;
  name: string;
  status: string;
  sharedEnabled: boolean;
  idleOnly: boolean;
  maxConcurrency: number;
  dailyJobLimit: number;
  dailyUsed: number;
  tokenAgeDays: number | null;
  tokenRotationSuggested: boolean;
  cooldownUntil: string | null;
  modelsJson?: {
    registered_models?: string[];
    shared_models?: string[];
    hardware?: Record<string, unknown>;
    accepting_jobs?: boolean;
  } | null;
  lastHeartbeatAt?: string | null;
  createdAt?: string;
}

export interface ContributionSummary {
  credits: number;
  doneJobs: number;
  suspiciousJobs: number;
  durationMs: number;
  providers: ProviderNode[];
  onlineProviders: number;
  sharedModels: string[];
  recent: Array<Record<string, unknown>>;
  gate_enabled: boolean;
  gated_features: string[];
  min_credits: number;
  server_base_url: string;
}

export interface ProviderNodeCreated extends ProviderNode {
  nodeToken: string;
}

/** 我的模型设备（一个用户可自部署多台模型服务） */
export interface MyDevice {
  publicId: string;
  name: string;
  deviceCode: string;
  status: 'online' | 'offline';
  online: boolean;
  sharedEnabled: boolean;
  directEnabled: boolean;
  baseUrl: string;
  models: string[];
  sharedModels: string[];
  hardware: Record<string, unknown>;
  lastHeartbeatAt: string | null;
  lastDirectAt: string | null;
  createdAt: string | null;
  dailyUsed: number;
  dailyJobLimit: number;
  dailyDate: string | null;
  nodeToken?: string;
}

export interface MyDeviceDirectRun {
  ok: boolean;
  device: MyDevice;
  result: Record<string, unknown>;
}

export interface CreditEntry {
  publicId: string;
  delta: number;
  balanceAfter: number;
  pool?: 'earn' | 'purchased' | null;
  jobPublicId?: string | null;
  kind: 'earn' | 'spend' | 'topup' | 'refund';
  jobId?: number | null;
  operatorUserId?: number | null;
  note?: string | null;
  createdAt?: string;
}

export interface CreditSummary {
  balance: number;
  earnBalance: number;
  purchasedBalance: number;
  earnPerSec: number;
  searchEarnWeight: number;
  maxEarnPerJob: number;
  dailyEarnCap: number;
  baseCost: { predict: number; search: number };
  recent: CreditEntry[];
}

export interface CreditQuote {
  cost: number;
  balance: number;
  enough: boolean;
}

export interface AnnouncementItem {
  publicId: string;
  title: string;
  content: string;
  level: 'info' | 'success' | 'warning' | 'danger';
  tier: 'normal' | 'critical' | 'popup';
  forcePopup: boolean;
  publishedAt?: string | null;
}

export interface MessageItem {
  publicId: string;
  type?: string;
  title: string;
  body?: string | null;
  linkType?: string | null;
  linkPublicId?: string | null;
  readAt?: string | null;
  createdAt?: string | null;
}

export interface MessageListResult {
  items: MessageItem[];
  total: number;
  unread: number;
  limit: number;
  offset: number;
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

export interface RouteStepCandidate {
  product: string;
  reactants: string[];
  reactants_joined: string;
  probability?: number | null;
}

export interface RouteCandidate {
  steps: RouteStepCandidate[];
  num_steps: number;
  total_probability?: number | null;
  material_count?: number;
}

export interface InferModelItem {
  key: string;
  label: string;
  desc?: string;
  state: string;
  installed: boolean;
  default: boolean;
  load_seconds?: number;
}

export interface InferModelsResult {
  default_model: string;
  available: string[];
  models: InferModelItem[];
}

export interface JobRecord {
  publicId: string;
  kind: string;
  status: string;
  progressJson?: { phase?: string; percent?: number; elapsed_s?: number } | null;
  resultJson?: {
    model?: string;
    target?: string;
    search_backend?: string;
    preset?: string;
    algorithm?: string;
    graph_type?: string;
    value_fn?: string;
    and_node_cost_fn_class?: string;
    search_seconds?: number;
    cli_results_dir?: string;
    starting_materials?: string[];
    reactions?: Array<{
      reaction?: string;
      reactants?: string[];
      product?: string;
      probability?: number;
    }>;
    routes?: RouteCandidate[];
  } | null;
  /** 云端结果生命周期状态（社区作业）：available=本次可读；expired=超时已清除；none=无结果 */
  resultState?: 'available' | 'none' | 'expired' | string;
  /** 结果是否已过期清除（超过保留时长） */
  resultExpired?: boolean;
  /** 结果是否已显式保存到云端（不会因“用后丢弃”被清除） */
  resultSaved?: boolean;
  /** 本次响应交付后已从云端清除（未显式保存的社区结果“用后丢弃”） */
  resultDiscarded?: boolean;
  /** 结果保留截止时间（ISO） */
  resultExpiresAt?: string | null;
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

async function localFetch<T>(profile: ModelProfile, path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string> | undefined) || {})
  };
  if (profile.apiKey) headers.Authorization = `Bearer ${profile.apiKey}`;
  const base = String(profile.baseUrl || '').replace(/\/$/, '');
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: 'omit',
    signal: AbortSignal.timeout(profile.timeoutMs || 60000)
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = payload?.detail || payload?.error || payload?.message;
    throw new Error(typeof detail === 'string' ? detail : `本地模型服务返回 HTTP ${res.status}`);
  }
  return payload as T;
}

function mapLocalJob(raw: any, publicId?: string): JobRecord {
  const result = raw?.result && typeof raw.result === 'object' ? raw.result : null;
  return {
    publicId: raw?.job_id || publicId || '',
    kind: raw?.kind || 'predict',
    status: raw?.status || 'queued',
    progressJson: raw?.progress || null,
    resultJson: result,
    errorCode: raw?.error_code || undefined,
    errorText: typeof raw?.error === 'string' ? raw.error : (raw?.error ? JSON.stringify(raw.error) : undefined),
    createdAt: raw?.created_at ? new Date(Number(raw.created_at) * 1000).toISOString() : undefined
  };
}

async function submitJob(payload: { kind: 'predict' | 'search'; smiles: string; num_results?: number; [key: string]: unknown }): Promise<JobRecord> {
  const profile = activeModelProfile();
  if (profile?.mode === 'device' && profile.devicePublicId) {
    const res = await runMyDevice(profile.devicePublicId, {
      kind: payload.kind,
      params: { ...payload, ...(profile.model ? { model: profile.model } : {}) },
      timeoutMs: profile.timeoutMs || 120000
    });
    const raw = res.result || {};
    const result = (raw?.result && typeof raw.result === 'object' ? raw.result : raw) as Record<string, unknown>;
    if (payload.kind === 'predict' && !result.reactions && Array.isArray(result.results)) {
      result.reactions = result.results;
    }
    return {
      publicId: String(raw?.job_id || ''),
      kind: payload.kind,
      status: 'done',
      resultJson: result as JobRecord['resultJson']
    };
  }
  if (profile?.mode === 'local') {
    const body = { action: 'jobs', kind: payload.kind, params: payload, model: profile.model || payload.model };
    const data = await localFetch<any>(profile, '/', { method: 'POST', body: JSON.stringify(body) });
    return mapLocalJob(data);
  }
  const merged: Record<string, unknown> = { ...payload };
  if (profile?.provider && !merged.provider) merged.provider = profile.provider;
  if (profile?.model && !merged.model) merged.model = profile.model;
  return post<JobRecord>(`${APP_CONFIG.apiPrefix}/jobs`, merged);
}

async function listInferModels(): Promise<InferModelsResult> {
  const profile = activeModelProfile();
  if (profile?.mode === 'device' && profile.devicePublicId) {
    const devices = await listMyDevices();
    const device = devices.items.find(d => d.publicId === profile.devicePublicId);
    const models = device?.models || [];
    return {
      default_model: models[0] || profile.model || '',
      available: models,
      models: models.map(key => ({ key, label: key, desc: device?.name || '我的模型设备', state: 'ready', installed: true, default: key === (models[0] || profile.model) }))
    };
  }
  if (profile?.mode === 'local') {
    const data = await localFetch<any>(profile, '/', { method: 'POST', body: JSON.stringify({ action: 'models/available' }) });
    const allowed = new Set<string>(Array.isArray(data?.models) ? data.models : []);
    const details = Array.isArray(data?.details) ? data.details : [];
    return {
      default_model: data?.default_model || '',
      available: [...allowed],
      models: details.map((m: any) => ({
        key: m.key,
        label: m.label || m.key,
        desc: m.reason || '',
        state: m.state || (allowed.has(m.key) ? 'ready' : 'idle'),
        installed: Boolean(m.installed),
        default: m.key === data?.default_model,
        load_seconds: m.load_seconds
      }))
    };
  }
  return get<InferModelsResult>(`${APP_CONFIG.apiPrefix}/models`);
}

async function getJob(publicId: string): Promise<JobRecord> {
  const profile = activeModelProfile();
  if (profile?.mode === 'device') {
    return { publicId, kind: 'predict', status: 'done' };
  }
  if (profile?.mode === 'local') {
    const data = await localFetch<any>(profile, '/', { method: 'POST', body: JSON.stringify({ action: 'job', job_id: publicId }) });
    return mapLocalJob(data, publicId);
  }
  return get<JobRecord>(`${APP_CONFIG.apiPrefix}/jobs/${publicId}`);
}

async function cancelJob(publicId: string): Promise<JobRecord> {
  const profile = activeModelProfile();
  if (profile?.mode === 'local') {
    const data = await localFetch<any>(profile, '/', { method: 'POST', body: JSON.stringify({ action: 'job/cancel', job_id: publicId }) });
    return mapLocalJob(data, publicId);
  }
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

/**
 * 拍照 OCR：完全在浏览器本地运行（tesseract.js），不调用云端与本地模型服务。
 * 首次使用会按需加载英文识别模型，图片不会离开本机。
 */
async function ocrImage(file: File): Promise<OcrResult> {
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng', 1, {
      logger: () => {}
    });
    try {
      const { data } = await worker.recognize(file);
      const text = String(data.text || '').trim();
      return {
        ok: true,
        text,
        lines: text ? text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : []
      };
    } finally {
      await worker.terminate();
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '本地 OCR 识别失败' };
  }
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

function getContribution(): Promise<ContributionSummary> {
  return get<ContributionSummary>(`${APP_CONFIG.apiPrefix}/contribution`);
}

function getCreditSummary(): Promise<CreditSummary> {
  return get<CreditSummary>(`${APP_CONFIG.apiPrefix}/credits`);
}

/** 拉取管理后台发布的有效公告（仅服务器模式；本地模式不连服务器） */
async function getAnnouncements(): Promise<AnnouncementItem[]> {
  if (modelSettings.value.mode !== 'server') return [];
  const res = await get<{ items?: AnnouncementItem[] }>(`${APP_CONFIG.apiPrefix}/announcements`).catch(() => ({ items: [] }));
  return Array.isArray(res?.items) ? res.items : [];
}

/** 站内消息中心：列表 / 未读数 / 标记已读 / 删除（需登录，仅服务器模式） */
async function getMessages(params: { limit?: number; offset?: number; unread?: boolean } = {}): Promise<MessageListResult> {
  if (modelSettings.value.mode !== 'server') return { items: [], total: 0, unread: 0, limit: 50, offset: 0 };
  const query = new URLSearchParams();
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  if (params.unread) query.set('unread', '1');
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const res = await get<MessageListResult>(`${APP_CONFIG.apiPrefix}/messages${suffix}`).catch(() => ({
    items: [],
    total: 0,
    unread: 0,
    limit: 50,
    offset: 0
  }));
  return {
    items: Array.isArray(res?.items) ? res.items : [],
    total: Number(res?.total || 0),
    unread: Number(res?.unread || 0),
    limit: Number(res?.limit || 50),
    offset: Number(res?.offset || 0)
  };
}

function markMessageRead(publicId: string): Promise<{ ok: boolean }> {
  return post<{ ok: boolean }>(`${APP_CONFIG.apiPrefix}/messages/${encodeURIComponent(publicId)}/read`, {});
}

function markAllMessagesRead(): Promise<{ ok: boolean }> {
  return post<{ ok: boolean }>(`${APP_CONFIG.apiPrefix}/messages/read-all`, {});
}

function deleteMessage(publicId: string): Promise<{ deleted: boolean; publicId: string }> {
  return del<{ deleted: boolean; publicId: string }>(`${APP_CONFIG.apiPrefix}/messages/${encodeURIComponent(publicId)}`);
}

function quoteCredits(payload: Record<string, unknown>): Promise<CreditQuote> {
  return post<CreditQuote>(`${APP_CONFIG.apiPrefix}/credits/quote`, payload);
}

function createProviderNode(payload: { name?: string; dailyJobLimit?: number }): Promise<ProviderNodeCreated> {
  return post<ProviderNodeCreated>(`${APP_CONFIG.apiPrefix}/provider-nodes`, payload);
}

function updateProviderNode(publicId: string, payload: Record<string, unknown>): Promise<ProviderNode> {
  return patch<ProviderNode>(`${APP_CONFIG.apiPrefix}/provider-nodes/${publicId}`, payload);
}

function rotateProviderNode(publicId: string): Promise<ProviderNodeCreated> {
  return post<ProviderNodeCreated>(`${APP_CONFIG.apiPrefix}/provider-nodes/${publicId}/rotate`, {});
}

function deleteProviderNode(publicId: string): Promise<{ deleted: boolean }> {
  return del<{ deleted: boolean }>(`${APP_CONFIG.apiPrefix}/provider-nodes/${publicId}`);
}

/** 我的模型设备：登录后可查看自己名下所有自部署模型服务，并直接使用指定设备 */
function listMyDevices(): Promise<{ items: MyDevice[]; online_count: number }> {
  return get<{ items: MyDevice[]; online_count: number }>(`${APP_CONFIG.apiPrefix}/my-devices`);
}

function createMyDevice(payload: { name?: string; device_code?: string }): Promise<MyDevice> {
  return post<MyDevice>(`${APP_CONFIG.apiPrefix}/my-devices`, payload);
}

function updateMyDevice(publicId: string, payload: Record<string, unknown>): Promise<MyDevice> {
  return patch<MyDevice>(`${APP_CONFIG.apiPrefix}/my-devices/${publicId}`, payload);
}

function rotateMyDevice(publicId: string): Promise<MyDevice> {
  return post<MyDevice>(`${APP_CONFIG.apiPrefix}/my-devices/${publicId}/rotate`, {});
}

function deleteMyDevice(publicId: string): Promise<{ deleted: boolean }> {
  return del<{ deleted: boolean }>(`${APP_CONFIG.apiPrefix}/my-devices/${publicId}`);
}

function runMyDevice(publicId: string, payload: { kind?: string; params?: Record<string, unknown>; timeoutMs?: number }): Promise<MyDeviceDirectRun> {
  return post<MyDeviceDirectRun>(`${APP_CONFIG.apiPrefix}/my-devices/${publicId}/run`, payload);
}

export {
  getContribution,
  getCreditSummary,
  quoteCredits,
  getAnnouncements,
  getMessages,
  markMessageRead,
  markAllMessagesRead,
  deleteMessage,
  createProviderNode,
  updateProviderNode,
  rotateProviderNode,
  deleteProviderNode,
  listMyDevices,
  createMyDevice,
  updateMyDevice,
  rotateMyDevice,
  deleteMyDevice,
  runMyDevice,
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
  listInferModels,
  getJob,
  cancelJob,
  ocrImage,
  createShare,
  getPublicShare,
  parseStructure,
  depictStructure
};
