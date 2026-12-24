<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Check, Pencil, Plus, Trash2, X } from '@lucide/vue';
import {
  activateLlmProfile,
  deleteLlmProfile,
  listLlmProfiles,
  saveLlmProfile,
  type LlmProfileItem
} from '@/api/retrosyn';

const loading = ref(false);
const error = ref('');
const message = ref('');
const items = ref<LlmProfileItem[]>([]);
const formOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const form = ref({
  name: '',
  baseUrl: '',
  model: '',
  apiKey: '',
  maxTokens: '',
  temperature: '',
  active: false
});

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const data = await listLlmProfiles();
    items.value = data.items || [];
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载 LLM 配置失败（需登录）';
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editingId.value = '';
  form.value = { name: '', baseUrl: '', model: '', apiKey: '', maxTokens: '', temperature: '', active: false };
  formOpen.value = true;
  error.value = '';
}

function openEdit(item: LlmProfileItem): void {
  editingId.value = item.publicId || '';
  form.value = {
    name: item.name || '',
    baseUrl: item.baseUrl || '',
    model: item.model || '',
    apiKey: '',
    maxTokens: item.maxTokens ? String(item.maxTokens) : '',
    temperature: item.temperature !== null && item.temperature !== undefined ? String(item.temperature) : '',
    active: Boolean(item.active)
  };
  formOpen.value = true;
  error.value = '';
}

async function save(): Promise<void> {
  error.value = '';
  message.value = '';
  if (!form.value.name.trim() || !form.value.baseUrl.trim() || !form.value.model.trim()) {
    error.value = '请填写名称、Base URL 和模型';
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, unknown> = {
      name: form.value.name.trim(),
      baseUrl: form.value.baseUrl.trim(),
      model: form.value.model.trim(),
      active: form.value.active
    };
    if (editingId.value) payload.publicId = editingId.value;
    if (form.value.apiKey.trim()) payload.apiKey = form.value.apiKey.trim();
    if (form.value.maxTokens) payload.maxTokens = Number(form.value.maxTokens);
    if (form.value.temperature !== '') payload.temperature = Number(form.value.temperature);
    await saveLlmProfile(payload);
    message.value = 'LLM 配置已保存';
    formOpen.value = false;
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function activate(publicId: string): Promise<void> {
  error.value = '';
  try {
    await activateLlmProfile(publicId);
    message.value = '已设为当前配置';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '设置失败';
  }
}

async function remove(publicId: string): Promise<void> {
  error.value = '';
  try {
    await deleteLlmProfile(publicId);
    message.value = '配置已删除';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败';
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="row row--between">
        <div>
          <div class="t-14 fw-600">
            官方共享 LLM
          </div>
          <div class="t-12 muted">
            由服务器环境变量配置，无个人配置时默认使用
          </div>
        </div>
        <span class="chip chip--primary">共享</span>
      </div>
    </article>

    <div class="row row--between">
      <span class="t-14 fw-600">个人 LLM 配置</span>
      <button
        class="btn btn--primary btn--sm"
        type="button"
        @click="openCreate"
      >
        <Plus :size="14" />
        添加配置
      </button>
    </div>

    <div
      v-if="loading"
      class="t-12 muted"
    >
      加载中…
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

    <form
      v-if="formOpen"
      class="card stack-sm"
      @submit.prevent="save"
    >
      <div class="row row--between">
        <strong class="t-14 fw-600">{{ editingId ? '编辑 LLM 配置' : '添加 LLM 配置' }}</strong>
        <button
          class="icon-btn"
          style="width:32px;height:32px"
          type="button"
          aria-label="关闭"
          @click="formOpen = false"
        >
          <X :size="16" />
        </button>
      </div>
      <div class="field">
        <label>名称</label>
        <input
          v-model="form.name"
          class="input"
          placeholder="例如：我的 OpenAI 兼容服务"
        >
      </div>
      <div class="field">
        <label>Base URL</label>
        <input
          v-model="form.baseUrl"
          class="input mono"
          placeholder="https://api.example.com/v1"
        >
      </div>
      <div class="field">
        <label>模型</label>
        <input
          v-model="form.model"
          class="input mono"
          placeholder="gpt-4o-mini"
        >
      </div>
      <div class="field">
        <label>API Key{{ editingId ? '（留空不修改）' : '' }}</label>
        <input
          v-model="form.apiKey"
          class="input mono"
          type="password"
          placeholder="sk-..."
        >
      </div>
      <div class="row">
        <div
          class="field"
          style="flex:1"
        >
          <label>max_tokens</label>
          <input
            v-model="form.maxTokens"
            class="input mono"
            type="number"
            placeholder="可选"
          >
        </div>
        <div
          class="field"
          style="flex:1"
        >
          <label>temperature</label>
          <input
            v-model="form.temperature"
            class="input mono"
            type="number"
            step="0.1"
            placeholder="0.2"
          >
        </div>
      </div>
      <label class="row t-12 muted">
        <input
          v-model="form.active"
          type="checkbox"
        >
        <span>保存后设为当前配置</span>
      </label>
      <div class="row">
        <button
          class="btn btn--primary"
          type="submit"
          :disabled="saving"
        >
          {{ saving ? '保存中…' : '保存' }}
        </button>
        <button
          class="btn btn--ghost"
          type="button"
          @click="formOpen = false"
        >
          取消
        </button>
      </div>
    </form>

    <div
      v-if="!loading && items.length === 0"
      class="empty-state"
    >
      还没有个人 LLM 配置
    </div>
    <article
      v-for="item in items"
      :key="item.publicId"
      class="card stack-sm"
    >
      <div class="row row--between">
        <strong class="t-14 fw-600">{{ item.name }}</strong>
        <span
          v-if="item.active"
          class="chip chip--primary"
        >当前</span>
      </div>
      <div class="t-12 muted mono">
        {{ item.model || '未填写模型' }} · {{ item.baseUrl || '—' }}
      </div>
      <div
        v-if="item.apiKeyMasked"
        class="t-12 muted mono"
      >
        Key: {{ item.apiKeyMasked }}
      </div>
      <div class="row row--wrap">
        <button
          v-if="!item.active && item.publicId"
          class="btn btn--sm"
          type="button"
          @click="activate(item.publicId)"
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
          v-if="item.publicId"
          class="btn btn--sm btn--danger"
          type="button"
          @click="remove(item.publicId)"
        >
          <Trash2 :size="14" />
          删除
        </button>
      </div>
    </article>
  </section>
</template>
