<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Download, Trash2, Upload } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { BackupSnapshot } from '@/local/types';

const store = useRetrosynStore();
const message = ref('');
const error = ref('');
const fileInput = ref<HTMLInputElement | null>(null);

async function exportBackup(): Promise<void> {
  error.value = '';
  message.value = '';
  try {
    const snapshot = await store.exportAll();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retrosyn-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    message.value = '已导出本地备份';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导出失败';
  }
}

function pickFile(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  error.value = '';
  message.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const snapshot = JSON.parse(await file.text()) as BackupSnapshot;
    await store.importAll(snapshot);
    message.value = '已从备份恢复';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导入失败';
  } finally {
    if (fileInput.value) fileInput.value.value = '';
  }
}

async function clearDemo(): Promise<void> {
  error.value = '';
  await store.clearDemo();
  message.value = '已清除演示数据';
}

async function resetAll(): Promise<void> {
  if (!window.confirm('确认清空本机全部数据？此操作不可撤销，建议先导出备份。')) return;
  error.value = '';
  await store.resetLocalData();
  message.value = '本机数据已清空';
}

function loadDemo(): void {
  void store.seedDemo().then(() => {
    message.value = '已载入预览数据';
  });
}

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="t-14 fw-600">
        存储占用
      </div>
      <div class="row row--wrap">
        <span class="chip chip--primary">{{ store.projects.length }} 项目</span>
        <span class="chip">{{ store.routes.length }} 路线</span>
        <span class="chip">{{ store.steps.length }} 步骤</span>
        <span class="chip">{{ store.experiments.length }} 实验</span>
        <span class="chip">{{ store.notes.length }} 笔记</span>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        本地备份
      </div>
      <div class="row row--wrap">
        <button
          class="btn"
          type="button"
          @click="exportBackup"
        >
          <Download :size="16" />
          导出备份
        </button>
        <button
          class="btn"
          type="button"
          @click="pickFile"
        >
          <Upload :size="16" />
          导入备份
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="application/json"
          hidden
          @change="onFile"
        >
        <button
          class="btn btn--primary"
          type="button"
          @click="loadDemo"
        >
          载入预览数据
        </button>
        <button
          class="btn"
          type="button"
          @click="clearDemo"
        >
          清除演示数据
        </button>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        重置
      </div>
      <div class="row row--between">
        <span class="t-12 muted">清空本机所有项目、路线、步骤、实验、笔记</span>
        <button
          class="btn btn--sm btn--danger"
          type="button"
          @click="resetAll"
        >
          <Trash2 :size="14" />
          重置本地数据
        </button>
      </div>
    </article>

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
  </section>
</template>
