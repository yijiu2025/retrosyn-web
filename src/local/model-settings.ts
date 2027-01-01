/**
 * 模型设置：与 LLM 配置一样由用户自行填写供应商/接口地址/API Key/模型名称。
 * 三种运行模式：
 *   - local  ：前端直连本地模型后端（RSIP v1），不经服务器、不上传任务数据
 *   - server ：经 RetroSyn 服务器 API 调度（官方推理或社区节点出站领取）
 *   - device ：经 RetroSyn 服务器「我的模型设备」直接使用自己绑定的某台模型设备
 * 配置保存在本机浏览器，不依赖登录，离线也能修改本地模式。
 */
import { ref } from 'vue';
import { cachedEndpoint, FALLBACK_API_BASE } from '@/config/endpoint';

export type ModelMode = 'local' | 'server' | 'device';
export type ModelVendor = 'local-infer' | 'custom' | 'official' | 'community' | 'my-device';

export interface ModelProfile {
  id: string;
  name: string;
  vendor: ModelVendor;
  mode: ModelMode;
  baseUrl: string;
  apiKey: string;
  model: string;
  provider?: 'official' | 'community';
  devicePublicId?: string;
  deviceCode?: string;
  timeoutMs?: number;
  active?: boolean;
  updatedAt?: number;
}

interface ModelSettingsState {
  version: number;
  mode: ModelMode;
  activeByMode: Record<ModelMode, string>;
  profiles: ModelProfile[];
}

const STORAGE_KEY = 'retrosyn:model-settings:v1';

function defaultState(): ModelSettingsState {
  const serverBase = cachedEndpoint()?.api_base || window.location.origin || FALLBACK_API_BASE;
  const localId = 'builtin-local';
  const serverId = 'builtin-server';
  return {
    version: 1,
    mode: 'server',
    activeByMode: { local: localId, server: serverId, device: '' },
    profiles: [
      {
        id: serverId,
        name: '服务器调度',
        vendor: 'community',
        mode: 'server',
        baseUrl: serverBase,
        apiKey: '',
        model: 'pistachio',
        provider: 'community',
        timeoutMs: 60000,
        updatedAt: Date.now()
      },
      {
        id: localId,
        name: '本地模型后端',
        vendor: 'local-infer',
        mode: 'local',
        baseUrl: '/local-infer',
        apiKey: '',
        model: 'pistachio',
        timeoutMs: 60000,
        updatedAt: Date.now()
      }
    ]
  };
}

function loadState(): ModelSettingsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<ModelSettingsState>;
    if (!Array.isArray(parsed.profiles) || !parsed.profiles.length) return defaultState();
    const base = defaultState();
    return {
      version: 1,
      mode: parsed.mode === 'local' ? 'local' : 'server',
      activeByMode: {
        local: base.activeByMode.local,
        server: base.activeByMode.server,
        device: '',
        ...(parsed.activeByMode || {})
      },
      profiles: parsed.profiles.map(p => ({ ...p, baseUrl: String(p.baseUrl || '').replace(/\/$/, '') }))
    };
  } catch {
    return defaultState();
  }
}

const state = ref<ModelSettingsState>(loadState());

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value));
  } catch {
    // 忽略隐私模式下的存储异常
  }
}

export const modelSettings = state;

export function activeModelProfile(): ModelProfile | null {
  const mode = state.value.mode;
  const activeId = state.value.activeByMode[mode];
  return (
    state.value.profiles.find(p => p.id === activeId && p.mode === mode) ||
    state.value.profiles.find(p => p.mode === mode) ||
    null
  );
}

export function setModelMode(mode: ModelMode): void {
  state.value.mode = mode;
  persist();
}

export function activateModelProfile(id: string): void {
  const found = state.value.profiles.find(p => p.id === id);
  if (!found) return;
  state.value.activeByMode[found.mode] = found.id;
  state.value.mode = found.mode;
  persist();
}

export function upsertModelProfile(profile: ModelProfile): void {
  const normalized: ModelProfile = {
    ...profile,
    baseUrl: String(profile.baseUrl || '').trim().replace(/\/$/, ''),
    name: String(profile.name || '').trim() || '未命名模型',
    model: String(profile.model || '').trim(),
    apiKey: String(profile.apiKey || '').trim(),
    updatedAt: Date.now()
  };
  const idx = state.value.profiles.findIndex(p => p.id === normalized.id);
  if (idx >= 0) state.value.profiles.splice(idx, 1, normalized);
  else state.value.profiles.push(normalized);
  state.value.activeByMode[normalized.mode] = normalized.id;
  state.value.mode = normalized.mode;
  persist();
}

export function removeModelProfile(id: string): void {
  state.value.profiles = state.value.profiles.filter(p => p.id !== id);
  if (!state.value.profiles.length) state.value.profiles = defaultState().profiles;
  for (const mode of ['local', 'server', 'device'] as ModelMode[]) {
    if (!state.value.profiles.some(p => p.id === state.value.activeByMode[mode] && p.mode === mode)) {
      state.value.activeByMode[mode] = state.value.profiles.find(p => p.mode === mode)?.id || '';
    }
  }
  persist();
}

export function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}${'•'.repeat(Math.min(24, key.length - 8))}${key.slice(-4)}`;
}

/** 测试模型服务连通性；本地模式走统一入口 POST /（action 参数区分服务），服务器模式走后端健康检查 */
export async function testModelConnection(profile: Pick<ModelProfile, 'mode' | 'baseUrl' | 'apiKey'>): Promise<{
  ok: boolean;
  message: string;
  models?: string[];
  defaultModel?: string;
}> {
  const base = String(profile.baseUrl || '').trim().replace(/\/$/, '');
  if (!base || (!/^https?:\/\//i.test(base) && !base.startsWith('/'))) {
    return { ok: false, message: '请填写有效的 http/https 接口地址或本地代理路径（如 /local-infer）' };
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (profile.apiKey) headers.Authorization = `Bearer ${profile.apiKey}`;
  const timeoutMs = 8000;

  try {
    if (profile.mode === 'local') {
      const res = await fetch(`${base}/`, { method: 'POST', headers, body: JSON.stringify({ action: 'health' }), signal: AbortSignal.timeout(timeoutMs) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.detail || data?.message || `HTTP ${res.status}`);
      const modelRes = await fetch(`${base}/`, { method: 'POST', headers, body: JSON.stringify({ action: 'models/available' }), signal: AbortSignal.timeout(timeoutMs) });
      const modelData = modelRes.ok ? await modelRes.json().catch(() => null) : null;
      const models: string[] = Array.isArray(modelData?.models) ? modelData.models : [];
      return {
        ok: true,
        message: '本地模型后端连接正常',
        models,
        defaultModel: modelData?.default_model || ''
      };
    }
    const candidates = [`${base}/api/retrosyn/v1/health`, `${base}/v1/health/ready`, `${base}/api/retrosyn/v1/models`];
    let lastError = '';
    for (const url of candidates) {
      try {
        const res = await fetch(url, { headers, credentials: 'include', signal: AbortSignal.timeout(timeoutMs) });
        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          continue;
        }
        const data = await res.json().catch(() => null);
        if (data?.code === 200 || data?.ok === true || data?.status === 'ok') {
          return { ok: true, message: '服务器连接正常', models: [] };
        }
        lastError = data?.message || '服务端返回异常';
      } catch (err) {
        lastError = err instanceof Error ? err.message : '连接失败';
      }
    }
    return { ok: false, message: lastError || '服务器连接失败' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : '连接失败' };
  }
}
