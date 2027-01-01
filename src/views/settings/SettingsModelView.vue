<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from '@lucide/vue';
import {
  activateModelProfile,
  maskApiKey,
  modelSettings,
  removeModelProfile,
  setModelMode,
  testModelConnection,
  upsertModelProfile,
  type ModelMode,
  type ModelProfile,
  type ModelVendor
} from '@/local/model-settings';
import { cachedEndpoint, FALLBACK_API_BASE } from '@/config/endpoint';

const currentApiBase = computed(() => cachedEndpoint()?.api_base || window.location.origin || FALLBACK_API_BASE);
const mode = computed(() => modelSettings.value.mode);
const profiles = computed(() => modelSettings.value.profiles);
const activeProfile = computed(() => {
  const id = modelSettings.value.activeByMode[mode.value];
  return profiles.value.find(p => p.id === id && p.mode === mode.value) || profiles.value.find(p => p.mode === mode.value) || null;
});

const message = ref('');
const error = ref('');
const dialogOpen = ref(false);
const saving = ref(false);
const testing = ref(false);
const testResult = ref<{ ok: boolean; message: string; models?: string[] } | null>(null);
const showKey = ref(false);
const availableModels = ref<string[]>([]);
const editingId = ref('');

const VENDOR_OPTIONS: Array<{ value: ModelVendor; label: string; mode?: ModelMode; provider?: 'official' | 'community' }> = [
  { value: 'local-infer', label: '本地模型后端（RSIP v1）', mode: 'local' },
  { value: 'custom', label: '自定义（兼容 API）' },
  { value: 'official', label: '服务器官方推理', mode: 'server', provider: 'official' },
  { value: 'community', label: '服务器社区算力', mode: 'server', provider: 'community' }
];

const form = ref({
  name: '',
  vendor: 'custom' as ModelVendor,
  mode: 'server' as ModelMode,
  baseUrl: '',
  apiKey: '',
  model: '',
  provider: 'community' as 'official' | 'community',
  timeoutMs: 60000
});

function openCreate(): void {
  editingId.value = '';
  const isLocal = mode.value === 'local';
  form.value = {
    name: '',
    vendor: isLocal ? 'local-infer' : 'custom',
    mode: mode.value,
    baseUrl: isLocal ? '/local-infer' : currentApiBase.value,
    apiKey: '',
    model: activeProfile.value?.model || '',
    provider: 'community',
    timeoutMs: 60000
  };
  showKey.value = false;
  testResult.value = null;
  availableModels.value = [];
  error.value = '';
  dialogOpen.value = true;
}

function openEdit(item: ModelProfile): void {
  editingId.value = item.id;
  form.value = {
    name: item.name || '',
    vendor: item.vendor || 'custom',
    mode: item.mode || 'server',
    baseUrl: item.baseUrl || '',
    apiKey: item.apiKey || '',
    model: item.model || '',
    provider: item.provider || 'community',
    timeoutMs: Number(item.timeoutMs) || 60000
  };
  showKey.value = false;
  testResult.value = null;
  availableModels.value = [];
  error.value = '';
  dialogOpen.value = true;
}

function onVendorChange(): void {
  const preset = VENDOR_OPTIONS.find(v => v.value === form.value.vendor);
  if (!preset) return;
  if (preset.mode) {
    form.value.mode = preset.mode;
    if (preset.mode === 'local' && (!form.value.baseUrl || form.value.baseUrl === currentApiBase.value || form.value.baseUrl === FALLBACK_API_BASE)) {
      form.value.baseUrl = '/local-infer';
    }
    if (preset.mode === 'server' && (form.value.baseUrl === '/local-infer' || form.value.baseUrl.includes('127.0.0.1:8001'))) {
      form.value.baseUrl = currentApiBase.value;
    }
  }
  if (preset.provider) form.value.provider = preset.provider;
}

async function testConnection(): Promise<void> {
  testing.value = true;
  testResult.value = null;
  try {
    const result = await testModelConnection(form.value);
    testResult.value = result;
    if (result.models?.length) availableModels.value = result.models;
    if (result.ok && !form.value.model && result.defaultModel) form.value.model = result.defaultModel;
  } finally {
    testing.value = false;
  }
}

function save(): void {
  error.value = '';
  message.value = '';
  const base = form.value.baseUrl.trim();
  if (!base || (!/^https?:\/\//i.test(base) && !base.startsWith('/'))) {
    error.value = '请填写有效的 http/https 接口地址或本地代理路径';
    return;
  }
  if (!form.value.model.trim()) {
    error.value = '请填写模型名称';
    return;
  }
  saving.value = true;
  try {
    const profile: ModelProfile = {
      id: editingId.value || `model-${Date.now().toString(36)}`,
      name: form.value.name.trim() || (form.value.mode === 'local' ? '本地模型后端' : '服务器模型'),
      vendor: form.value.vendor,
      mode: form.value.mode,
      baseUrl: form.value.baseUrl.trim().replace(/\/$/, ''),
      apiKey: form.value.apiKey.trim(),
      model: form.value.model.trim(),
      provider: form.value.mode === 'server' ? form.value.provider : undefined,
      timeoutMs: Math.max(5000, Number(form.value.timeoutMs) || 60000),
      active: true
    };
    upsertModelProfile(profile);
    message.value = `已保存并切换到「${profile.name}」（${profile.mode === 'local' ? '本地模式' : '服务器模式'}）`;
    dialogOpen.value = false;
  } finally {
    saving.value = false;
  }
}

function switchMode(next: ModelMode): void {
  setModelMode(next);
  message.value = next === 'local' ? '已切换到本地模式（前端直连本地模型后端）' : '已切换到通过服务器模式';
  error.value = '';
}

function choose(id: string): void {
  activateModelProfile(id);
  const p = profiles.value.find(x => x.id === id);
  message.value = p ? `已设为当前模型：${p.name}` : '';
}

function remove(id: string): void {
  removeModelProfile(id);
  message.value = '模型配置已删除';
}
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="t-14 fw-600">
        运行模式
      </div>
      <div class="t-12 muted">
        本地模式直连本机模型服务，不经服务器；服务器模式经 RetroSyn 后端调度（官方推理或社区算力节点）；我的设备模式直接使用自己绑定的某台模型服务。
      </div>
      <div class="mode-switch">
        <button
          class="mode-btn"
          :class="{ 'is-active': mode === 'local' }"
          type="button"
          @click="switchMode('local')"
        >
          本地模式
        </button>
        <button
          class="mode-btn"
          :class="{ 'is-active': mode === 'server' }"
          type="button"
          @click="switchMode('server')"
        >
          通过服务器模式
        </button>
        <button
          class="mode-btn"
          :class="{ 'is-active': mode === 'device' }"
          type="button"
          @click="$router.push({ name: 'settingsMyDevices' })"
        >
          我的模型设备
        </button>
      </div>
      <div
        v-if="activeProfile"
        class="t-12 muted mono"
      >
        当前：{{ activeProfile.name }} · {{ activeProfile.baseUrl }} · {{ activeProfile.model }}
      </div>
    </article>

    <div class="row row--between">
      <span class="t-14 fw-600">模型配置</span>
      <button
        class="btn btn--primary btn--sm"
        type="button"
        @click="openCreate"
      >
        <Plus :size="14" />
        添加模型
      </button>
    </div>

    <div
      v-if="message"
      class="success-text"
    >
      {{ message }}
    </div>
    <div
      v-if="error"
      class="error-text"
    >
      {{ error }}
    </div>

    <div
      v-if="!profiles.length"
      class="empty-state"
    >
      还没有模型配置
    </div>
    <article
      v-for="item in profiles"
      :key="item.id"
      class="card stack-sm"
    >
      <div class="row row--between">
        <strong class="t-14 fw-600">{{ item.name }}</strong>
        <span
          v-if="activeProfile?.id === item.id"
          class="chip chip--primary"
        >当前</span>
      </div>
      <div class="t-12 muted">
        {{ item.mode === 'local' ? '本地模式' : (item.mode === 'device' ? '我的模型设备' : '服务器模式') }}
        <template v-if="item.mode === 'server' && item.provider">
          · {{ item.provider === 'community' ? '社区算力' : '官方推理' }}
        </template>
        · {{ item.model || '未填写模型' }}
      </div>
      <div class="t-12 muted mono">
        {{ item.baseUrl }}
      </div>
      <div
        v-if="item.apiKey"
        class="t-12 muted mono"
      >
        Key: {{ maskApiKey(item.apiKey) }}
      </div>
      <div class="row row--wrap">
        <button
          v-if="activeProfile?.id !== item.id"
          class="btn btn--sm"
          type="button"
          @click="choose(item.id)"
        >
          <Check :size="14" />
          设为当前
        </button>
        <button
          class="btn btn--sm"
          type="button"
          @click="openEdit(item)"
        >
          <Pencil :size="14" />
          编辑
        </button>
        <button
          class="btn btn--sm btn--danger"
          type="button"
          @click="remove(item.id)"
        >
          <Trash2 :size="14" />
          删除
        </button>
      </div>
    </article>

    <div
      v-if="dialogOpen"
      class="modal-mask"
      @click.self="dialogOpen = false"
    >
      <div class="modal-card">
        <div class="modal-head">
          <strong class="t-16 fw-600">{{ editingId ? '编辑模型' : '添加模型' }}</strong>
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="dialogOpen = false"
          >
            <X :size="18" />
          </button>
        </div>

        <div class="field">
          <label>供应商（仅支持 RSIP v1 / OpenAI 兼容协议 API）</label>
          <select
            v-model="form.vendor"
            class="select"
            @change="onVendorChange"
          >
            <option
              v-for="opt in VENDOR_OPTIONS"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div class="field">
          <label>运行模式</label>
          <div class="mode-switch">
            <button
              class="mode-btn"
              :class="{ 'is-active': form.mode === 'local' }"
              type="button"
              @click="form.mode = 'local'; form.vendor = form.vendor === 'official' || form.vendor === 'community' ? 'local-infer' : form.vendor"
            >
              本地模式
            </button>
            <button
              class="mode-btn"
              :class="{ 'is-active': form.mode === 'server' }"
              type="button"
              @click="form.mode = 'server'; form.vendor = form.vendor === 'local-infer' ? 'community' : form.vendor"
            >
              通过服务器模式
            </button>
          </div>
        </div>

        <div class="field">
          <label>接口地址</label>
          <input
            v-model="form.baseUrl"
            class="input mono"
            placeholder="/local-infer 或 http://127.0.0.1:8001 或 http://主机:5005"
          >
        </div>

        <div class="field">
          <label>API Key{{ form.mode === 'server' ? '（服务器模式可留空，使用登录态）' : '' }}</label>
          <div class="key-row">
            <div class="key-input">
              <input
                v-model="form.apiKey"
                class="input mono"
                :type="showKey ? 'text' : 'password'"
                placeholder="本地模型后端 Key，如 sk-rs-..."
              >
              <button
                class="eye-btn"
                type="button"
                :aria-label="showKey ? '隐藏' : '显示'"
                @click="showKey = !showKey"
              >
                <EyeOff v-if="showKey" :size="15" />
                <Eye v-else :size="15" />
              </button>
            </div>
            <button
              class="btn btn--sm"
              type="button"
              :disabled="testing"
              @click="testConnection"
            >
              {{ testing ? '测试中…' : '测试连接' }}
            </button>
          </div>
        </div>

        <div
          v-if="testResult"
          class="t-12"
          :class="testResult.ok ? 'success-text' : 'error-text'"
        >
          {{ testResult.message }}
        </div>

        <div class="field">
          <label>模型名称</label>
          <input
            v-model="form.model"
            class="input mono"
            list="retrosyn-model-names"
            placeholder="例如：pistachio"
          >
          <datalist id="retrosyn-model-names">
            <option
              v-for="name in availableModels"
              :key="name"
              :value="name"
            />
          </datalist>
        </div>

        <div class="field">
          <label>配置名称</label>
          <input
            v-model="form.name"
            class="input"
            placeholder="例如：本机 RTX 4070 / 服务器社区算力"
          >
        </div>

        <div class="field">
          <label>高级配置</label>
          <div class="chips-row">
            <span class="chip is-active">RSIP v1</span>
            <span
              v-if="form.mode === 'local'"
              class="chip is-active"
            >本机直连</span>
            <span
              v-else
              class="chip is-active"
            >{{ form.provider === 'community' ? '社区算力' : '官方推理' }}</span>
            <span class="chip">超时 {{ Math.round((Number(form.timeoutMs) || 60000) / 1000) }}s</span>
          </div>
          <div
            v-if="form.mode === 'server'"
            class="row row--wrap"
            style="margin-top:8px"
          >
            <button
              class="btn btn--sm"
              :class="{ 'btn--primary': form.provider === 'community' }"
              type="button"
              @click="form.provider = 'community'"
            >
              社区算力
            </button>
            <button
              class="btn btn--sm"
              :class="{ 'btn--primary': form.provider === 'official' }"
              type="button"
              @click="form.provider = 'official'"
            >
              官方推理
            </button>
          </div>
        </div>

        <div class="modal-foot">
          <button
            class="btn btn--ghost"
            type="button"
            @click="dialogOpen = false"
          >
            取消
          </button>
          <button
            class="btn btn--primary"
            type="button"
            :disabled="saving"
            @click="save"
          >
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mode-switch {
  display: flex;
  gap: 8px;
}
.mode-btn {
  flex: 1;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--border, rgba(128, 128, 128, 0.25));
  background: transparent;
  color: var(--text-secondary, inherit);
  font-size: 13px;
  cursor: pointer;
}
.mode-btn.is-active {
  background: var(--accent, #111827);
  color: var(--accent-fg, #fff);
  border-color: transparent;
  font-weight: 600;
}
.key-row {
  display: flex;
  gap: 8px;
  align-items: stretch;
}
.key-input {
  position: relative;
  flex: 1;
  min-width: 0;
}
.key-input .input {
  padding-right: 36px;
}
.eye-btn {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: var(--text-tertiary, #888);
  padding: 4px;
  cursor: pointer;
  display: inline-flex;
}
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal-card {
  width: 100%;
  max-width: 440px;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--bg-card, #fff);
  color: var(--text, #111);
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.2);
}
.modal-head,
.modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.modal-head .icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.modal-foot {
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}
</style>
