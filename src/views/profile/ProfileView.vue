<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Download, RefreshCw, Upload } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { BackupSnapshot } from '@/local/types';

const store = useRetrosynStore();
const message = ref('');
const error = ref('');
const serverStatus = ref<'unknown' | 'ok' | 'offline'>('unknown');
const serverMessage = ref('');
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
    message.value = '已导出本地备份快照';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导出失败';
  }
}

function pickImportFile(): void {
  fileInput.value?.click();
}

async function onImportFile(event: Event): Promise<void> {
  error.value = '';
  message.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const snapshot = JSON.parse(text) as BackupSnapshot;
    await store.importAll(snapshot);
    message.value = `已从备份恢复 ${store.projects.length} 个项目`;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导入失败';
  } finally {
    if (fileInput.value) fileInput.value.value = '';
  }
}

async function checkServer(): Promise<void> {
  serverStatus.value = 'unknown';
  serverMessage.value = '';
  try {
    const res = await fetch('/api/retrosyn/v1/health', { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    serverStatus.value = 'ok';
    serverMessage.value = '服务端可达（登录后可使用 LLM 与云端备份）';
  } catch (err) {
    serverStatus.value = 'offline';
    serverMessage.value = err instanceof Error ? err.message : '无法连接服务器';
  }
}

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <header>
      <h1 style="margin: 0; font-size: var(--rs-font-heading)">
        我的
      </h1>
      <div class="caption">
        本地优先 · 云端仅做备份
      </div>
    </header>

    <article class="glass-card stack">
      <h2 class="profile-title">
        本机数据
      </h2>
      <div class="row row--wrap">
        <span class="chip chip--primary">{{ store.projects.length }} 个项目</span>
        <span class="chip">{{ store.routes.length }} 条路线</span>
        <span class="chip">{{ store.steps.length }} 个步骤</span>
        <span class="chip">{{ store.experiments.length }} 条实验</span>
        <span class="chip">{{ store.notes.length }} 篇笔记</span>
      </div>
      <div class="row row--wrap">
        <button
          class="btn"
          type="button"
          @click="exportBackup"
        >
          <Download :size="16" />
          导出本地备份
        </button>
        <button
          class="btn"
          type="button"
          @click="pickImportFile"
        >
          <Upload :size="16" />
          从备份恢复
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="application/json"
          hidden
          @change="onImportFile"
        >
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
    </article>

    <article class="glass-card stack">
      <h2 class="profile-title">
        服务器与账号
      </h2>
      <p
        class="caption"
        style="margin: 0"
      >
        账号沿用 CoreFlow OAuth 2.1；LLM 分析需登录并连接服务器。普通用户 2 个任务，会员 50 个。
      </p>
      <div class="row">
        <button
          class="btn"
          type="button"
          @click="checkServer"
        >
          <RefreshCw :size="16" />
          检查服务端
        </button>
        <span class="caption">{{ serverMessage }}</span>
      </div>
    </article>

    <article class="glass-card stack">
      <h2 class="profile-title">
        关于
      </h2>
      <div class="caption">
        RetroSyn · 有机合成分析与实验记录
      </div>
      <div class="caption">
        Android 包名：com.retrosyn.app
      </div>
    </article>
  </section>
</template>

<style scoped>
.profile-title {
  margin: 0;
  font-size: var(--rs-font-title);
}
</style>
