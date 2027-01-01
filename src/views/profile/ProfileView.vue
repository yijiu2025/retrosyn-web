<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Bell,
  ChevronRight,
  Cpu,
  Database,
  Download,
  Info,
  LogOut,
  Boxes,
  Palette,
  RefreshCw,
  Server,
  Sparkles,
  Trash2,
  Upload,
  UserRound
} from '@lucide/vue';
import { useAuthStore } from '@/stores/auth';
import { useRetrosynStore } from '@/stores/retrosyn';
import {
  createCloudBackup,
  deleteCloudBackup,
  getCloudBackup,
  listCloudBackups,
  type CloudBackupItem
} from '@/api/retrosyn';
import type { BackupSnapshot } from '@/local/types';

const router = useRouter();
const store = useRetrosynStore();
const auth = useAuthStore();
const message = ref('');
const error = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const cloudItems = ref<CloudBackupItem[]>([]);
const cloudLoading = ref(false);
const cloudMessage = ref('');
const cloudError = ref('');

const menuItems = [
  { name: 'settingsServer', label: '服务器与同步', icon: Server },
  { name: 'settingsModel', label: '模型设置', icon: Boxes },
  { name: 'settingsMyDevices', label: '我的模型设备', icon: Cpu },
  { name: 'settingsCompute', label: '推理服务', icon: Cpu },
  { name: 'settingsProvider', label: '算力贡献与节点', icon: Sparkles },
  { name: 'settingsLlm', label: 'LLM 配置', icon: Sparkles },
  { name: 'settingsAppearance', label: '外观与交互', icon: Palette },
  { name: 'settingsNotifications', label: '通知', icon: Bell },
  { name: 'settingsStorage', label: '存储与离线数据', icon: Database },
  { name: 'settingsAbout', label: '关于与帮助', icon: Info }
];

const profileName = computed(
  () => auth.me?.user.name || auth.me?.user.username || '已登录用户'
);
const profileAvatar = computed(() => profileName.value.slice(0, 1).toUpperCase());
const quotaPercent = computed(() => {
  const quota = auth.me?.quota;
  if (!quota || !quota.limit) return 0;
  return Math.min(100, Math.round((quota.used / quota.limit) * 100));
});

function openSettings(name: string): void {
  void router.push({ name });
}

function goLogin(): void {
  void router.push({ name: 'login', query: { redirect: '/me' } });
}

async function doLogout(): Promise<void> {
  await auth.logout();
  message.value = '已退出登录';
}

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
    const snapshot = JSON.parse(await file.text()) as BackupSnapshot;
    await store.importAll(snapshot);
    message.value = `已从备份恢复 ${store.projects.length} 个项目`;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导入失败';
  } finally {
    if (fileInput.value) fileInput.value.value = '';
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
  await Promise.all([store.init(), auth.refresh()]);
});
</script>

<template>
  <section class="page">
    <article
      v-if="auth.me"
      class="card stack-sm"
    >
      <div class="row row--between">
        <div
          class="row"
          style="gap: 12px"
        >
          <span class="profile-avatar">{{ profileAvatar }}</span>
          <div
            class="stack-sm"
            style="gap: 2px"
          >
            <strong class="t-16 fw-600">{{ profileName }}</strong>
            <span class="t-12 muted">{{ auth.me.user.email || auth.me.user.uid }}</span>
          </div>
        </div>
        <span class="badge accent">{{ auth.me.quota.member ? 'PRO' : 'FREE' }}</span>
      </div>
      <div class="stack-sm">
        <div class="row row--between t-12 muted tabular">
          <span>项目配额</span>
          <span>{{ auth.me.quota.used }} / {{ auth.me.quota.limit }}</span>
        </div>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${quotaPercent}%` }"
          />
        </div>
      </div>
      <div class="row row--between row--wrap">
        <div class="row row--wrap">
          <span
            v-for="role in auth.me.user.roles"
            :key="role"
            class="chip"
          >{{ role }}</span>
        </div>
        <button
          class="btn btn--sm"
          type="button"
          @click="doLogout"
        >
          <LogOut :size="14" />
          退出登录
        </button>
      </div>
    </article>

    <button
      v-else
      class="card profile-login-card"
      type="button"
      @click="goLogin"
    >
      <div class="row row--between">
        <div
          class="row"
          style="gap: 12px"
        >
          <span class="profile-avatar profile-avatar--empty">
            <UserRound
              :size="22"
              :stroke-width="1.6"
            />
          </span>
          <div
            class="stack-sm"
            style="gap: 2px; text-align: left"
          >
            <strong class="t-16 fw-600">{{ auth.loading ? '检查登录状态…' : '未登录' }}</strong>
            <span class="t-12 muted">点击登录账号</span>
          </div>
        </div>
        <ChevronRight
          :size="18"
          class="muted"
          :stroke-width="1.6"
        />
      </div>
    </button>

    <article class="card stack-sm">
      <div class="row row--between">
        <strong class="t-14 fw-600">本机数据与云端备份</strong>
        <button
          class="btn btn--ghost btn--sm"
          type="button"
          :disabled="cloudLoading"
          @click="loadCloudBackups"
        >
          <RefreshCw :size="14" />
          云端快照
        </button>
      </div>
      <div class="t-12 muted tabular">
        {{ store.projects.length }} 项目 · {{ store.routes.length }} 路线 · {{ store.steps.length }} 步骤 ·
        {{ store.experiments.length }} 实验 · {{ store.notes.length }} 笔记
      </div>
      <div class="profile-actions">
        <button
          class="btn"
          type="button"
          @click="exportBackup"
        >
          <Download :size="15" />
          导出本地备份
        </button>
        <button
          class="btn btn--primary"
          type="button"
          :disabled="cloudLoading"
          @click="uploadCloudBackup"
        >
          上传快照
        </button>
        <button
          class="btn"
          type="button"
          @click="pickImportFile"
        >
          <Upload :size="15" />
          导入备份
        </button>
        <button
          class="btn"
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
      <input
        ref="fileInput"
        type="file"
        accept="application/json"
        hidden
        @change="onImportFile"
      >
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
        class="stack-sm"
      >
        <div
          v-for="item in cloudItems"
          :key="item.publicId"
          class="row row--between backup-row"
        >
          <div
            class="stack-sm"
            style="gap: 2px"
          >
            <strong class="t-12 fw-600">{{ item.note || item.deviceName || '备份快照' }}</strong>
            <span class="t-12 muted tabular">
              {{ new Date(item.createdAt || Date.now()).toLocaleString() }} ·
              {{ Math.ceil((item.sizeBytes || 0) / 1024) }} KB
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

    <article
      class="card"
      style="padding: 0; overflow: hidden"
    >
      <button
        v-for="item in menuItems"
        :key="item.name"
        class="menu-row"
        type="button"
        @click="openSettings(item.name)"
      >
        <span class="row">
          <component
            :is="item.icon"
            :size="17"
            :stroke-width="1.6"
          />
          <span>{{ item.label }}</span>
        </span>
        <ChevronRight
          :size="16"
          class="muted"
          :stroke-width="1.6"
        />
      </button>
    </article>
  </section>
</template>

<style scoped>
.profile-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.profile-actions .btn {
  width: 100%;
  padding: 0 8px;
}

.backup-row {
  padding-top: 8px;
  border-top: 1px solid var(--border);
}

.profile-login-card {
  width: 100%;
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.profile-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.profile-avatar--empty {
  background: var(--surface-subtle);
  color: var(--text-muted);
}
</style>
