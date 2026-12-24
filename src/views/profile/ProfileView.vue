<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Cloud, Download, RefreshCw, Trash2, Upload } from '@lucide/vue';
import LoginCard from '@/components/LoginCard.vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import {
  createCloudBackup,
  deleteCloudBackup,
  getCloudBackup,
  listCloudBackups,
  type CloudBackupItem
} from '@/api/retrosyn';
import type { BackupSnapshot } from '@/local/types';

const store = useRetrosynStore();
const message = ref('');
const error = ref('');
const serverStatus = ref<'unknown' | 'ok' | 'offline'>('unknown');
const serverMessage = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const cloudItems = ref<CloudBackupItem[]>([]);
const cloudLoading = ref(false);
const cloudMessage = ref('');
const cloudError = ref('');

async function loadCloudBackups(): Promise<void> {
  cloudError.value = '';
  cloudLoading.value = true;
  try {
    const data = await listCloudBackups();
    cloudItems.value = data.items || [];
  } catch (err) {
    cloudError.value = err instanceof Error ? err.message : '获取云端备份失败（需登录）';
  } finally {
    cloudLoading.value = false;
  }
}

async function uploadCloudBackup(): Promise<void> {
  cloudError.value = '';
  cloudMessage.value = '';
  cloudLoading.value = true;
  try {
    const snapshot = await store.exportAll();
    await createCloudBackup({
      content: JSON.stringify(snapshot),
      deviceName: navigator.platform || 'web',
      note: `本机 ${store.projects.length} 个项目`,
      encrypted: false
    });
    cloudMessage.value = '已上传本地快照到云端备份';
    await loadCloudBackups();
  } catch (err) {
    cloudError.value = err instanceof Error ? err.message : '上传云端备份失败（需登录）';
  } finally {
    cloudLoading.value = false;
  }
}

async function restoreCloudBackup(publicId: string): Promise<void> {
  cloudError.value = '';
  cloudMessage.value = '';
  cloudLoading.value = true;
  try {
    const detail = await getCloudBackup(publicId);
    const snapshot = JSON.parse(detail.content) as BackupSnapshot;
    await store.importAll(snapshot);
    cloudMessage.value = `已从云端备份恢复 ${store.projects.length} 个项目`;
  } catch (err) {
    cloudError.value = err instanceof Error ? err.message : '恢复失败';
  } finally {
    cloudLoading.value = false;
  }
}

async function removeCloudBackup(publicId: string): Promise<void> {
  cloudError.value = '';
  try {
    await deleteCloudBackup(publicId);
    cloudItems.value = cloudItems.value.filter(item => item.publicId !== publicId);
  } catch (err) {
    cloudError.value = err instanceof Error ? err.message : '删除失败';
  }
}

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

async function loadDemo(): Promise<void> {
  message.value = '';
  error.value = '';
  await store.seedDemo();
  message.value = '已载入预览数据';
}

async function clearDemo(): Promise<void> {
  message.value = '';
  error.value = '';
  await store.clearDemo();
  message.value = '已清除演示数据';
}

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <LoginCard />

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
      <div class="row">
        <Cloud :size="18" />
        <h2 class="profile-title">
          云端备份
        </h2>
      </div>
      <p
        class="caption"
        style="margin: 0"
      >
        本机数据仍是权威来源；云端只保存手动上传的快照，用于换机恢复。需登录账号。
      </p>
      <div class="row row--wrap">
        <button
          class="btn btn--primary"
          type="button"
          :disabled="cloudLoading"
          @click="uploadCloudBackup"
        >
          上传当前快照
        </button>
        <button
          class="btn"
          type="button"
          :disabled="cloudLoading"
          @click="loadCloudBackups"
        >
          <RefreshCw :size="16" />
          刷新云端列表
        </button>
      </div>
      <div
        v-if="cloudMessage"
        class="success-text"
      >
        {{ cloudMessage }}
      </div>
      <div
        v-if="cloudError"
        class="error-text"
      >
        {{ cloudError }}
      </div>
      <div
        v-if="cloudItems.length > 0"
        class="stack"
        style="gap: 8px"
      >
        <div
          v-for="item in cloudItems"
          :key="item.publicId"
          class="row row--between"
        >
          <div
            class="stack"
            style="gap: 2px"
          >
            <strong>{{ item.note || item.deviceName || '备份快照' }}</strong>
            <span class="caption">
              {{ new Date(item.createdAt || Date.now()).toLocaleString() }} · {{ Math.ceil((item.sizeBytes || 0) / 1024) }} KB
            </span>
          </div>
          <div class="row">
            <button
              class="btn btn--sm"
              type="button"
              :disabled="cloudLoading"
              @click="restoreCloudBackup(item.publicId)"
            >
              恢复
            </button>
            <button
              class="btn btn--sm btn--ghost btn--danger"
              type="button"
              aria-label="删除云端备份"
              @click="removeCloudBackup(item.publicId)"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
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
      <div class="row row--wrap">
        <button
          class="btn"
          type="button"
          @click="checkServer"
        >
          <RefreshCw :size="16" />
          检查服务端
        </button>
        <span
          v-if="serverStatus === 'ok'"
          class="chip chip--success"
        >在线</span>
        <span
          v-else-if="serverStatus === 'offline'"
          class="chip"
          style="color: var(--rs-danger)"
        >离线</span>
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
