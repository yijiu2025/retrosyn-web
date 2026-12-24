<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Check, Pencil, Plus, Trash2, X } from '@lucide/vue';
import {
  activateComputeProfile,
  deleteComputeProfile,
  listComputeProfiles,
  saveComputeProfile,
  type ComputeProfileItem
} from '@/api/retrosyn';

const loading = ref(false);
const error = ref('');
const message = ref('');
const items = ref<ComputeProfileItem[]>([]);
const formOpen = ref(false);
const editingId = ref('');
const saving = ref(false);
const communityEnabled = ref(localStorage.getItem('retrosyn-community-compute') === '1');
const form = ref({ name: '', baseUrl: '', apiKey: '', protocolVersion: '1', active: false });

function saveCommunity(): void {
  try {
    localStorage.setItem('retrosyn-community-compute', communityEnabled.value ? '1' : '0');
  } catch {
    // 忽略存储异常
  }
  message.value = communityEnabled.value ? '已开启社区算力' : '已关闭社区算力';
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const data = await listComputeProfiles();
    items.value = data.items || [];
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载推理源失败（需登录）';
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editingId.value = '';
  form.value = { name: '', baseUrl: '', apiKey: '', protocolVersion: '1', active: false };
  formOpen.value = true;
}

function openEdit(item: ComputeProfileItem): void {
  editingId.value = item.publicId || '';
  form.value = {
    name: item.name || '',
    baseUrl: item.baseUrl || '',
    apiKey: '',
    protocolVersion: item.protocolVersion || '1',
    active: Boolean(item.active)
  };
  formOpen.value = true;
}

async function save(): Promise<void> {
  error.value = '';
  message.value = '';
  if (!form.value.name.trim() || !form.value.baseUrl.trim()) {
    error.value = '请填写名称和 Base URL';
    return;
  }
  saving.value = true;
  try {
    const payload: Record<string, unknown> = {
      name: form.value.name.trim(),
      baseUrl: form.value.baseUrl.trim(),
      protocolVersion: form.value.protocolVersion,
      active: form.value.active
    };
    if (editingId.value) payload.publicId = editingId.value;
    if (form.value.apiKey.trim()) payload.apiKey = form.value.apiKey.trim();
    await saveComputeProfile(payload);
    message.value = '推理源已保存';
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
    await activateComputeProfile(publicId);
    message.value = '已设为默认推理源';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '设置失败';
  }
}

async function remove(publicId: string): Promise<void> {
  error.value = '';
  try {
    await deleteComputeProfile(publicId);
    message.value = '推理源已删除';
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
        <strong class="t-14 fw-600">官方推理服务</strong>
        <span class="chip chip--primary">默认</span>
      </div>
      <div class="t-12 muted">
        由服务器 RETROSIN_INFER_URL 配置，提供预测/搜索/OCR 能力
      </div>
    </article>

    <article class="card stack-sm">
      <div class="row row--between">
        <div>
          <div class="t-14 fw-600">
            允许使用社区算力
          </div>
          <div class="t-12 muted">
            离线或官方排队时优先使用
          </div>
        </div>
        <input
          v-model="communityEnabled"
          type="checkbox"
          @change="saveCommunity"
        >
      </div>
    </article>

    <div class="row row--between">
      <span class="t-14 fw-600">自定义推理 API</span>
      <button
        class="btn btn--primary btn--sm"
        type="button"
        @click="openCreate"
      >
        <Plus :size="14" />
        添加推理源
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
        <strong class="t-14 fw-600">{{ editingId ? '编辑推理源' : '添加推理源' }}</strong>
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
          placeholder="例如：我的 GPU 服务器"
        >
      </div>
      <div class="field">
        <label>Base URL</label>
        <input
          v-model="form.baseUrl"
          class="input mono"
          placeholder="https://infer.example.com"
        >
      </div>
      <div class="field">
        <label>API Key{{ editingId ? '（留空不修改）' : '' }}</label>
        <input
          v-model="form.apiKey"
          class="input mono"
          type="password"
          placeholder="可选"
        >
      </div>
      <div class="field">
        <label>协议版本</label>
        <select
          v-model="form.protocolVersion"
          class="select"
        >
          <option value="1">
            RSIP v1
          </option>
        </select>
      </div>
      <label class="row t-12 muted">
        <input
          v-model="form.active"
          type="checkbox"
        >
        <span>保存后设为默认</span>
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
      还没有自定义推理源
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
        >默认</span>
      </div>
      <div class="t-12 muted mono">
        {{ item.baseUrl }}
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
          设为默认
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
