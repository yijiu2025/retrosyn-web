<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RefreshCw } from '@lucide/vue';
import { createCloudBackup } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';

const store = useRetrosynStore();
const serverOrigin = window.location.origin;
const status = ref<'unknown' | 'ok' | 'offline'>('unknown');
const message = ref('');
const error = ref('');
const loading = ref(false);

async function testConnection(): Promise<void> {
  loading.value = true;
  error.value = '';
  message.value = '';
  try {
    const res = await fetch('/api/retrosyn/v1/health', { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { code?: number };
    if (data.code !== 200) throw new Error('服务端返回异常');
    status.value = 'ok';
    message.value = '服务器连接正常';
  } catch (err) {
    status.value = 'offline';
    error.value = err instanceof Error ? err.message : '无法连接服务器';
  } finally {
    loading.value = false;
  }
}

async function uploadSnapshot(): Promise<void> {
  loading.value = true;
  error.value = '';
  message.value = '';
  try {
    await store.init();
    const snapshot = await store.exportAll();
    await createCloudBackup({
      content: JSON.stringify(snapshot),
      deviceName: navigator.platform || 'web',
      note: `手动同步 ${store.projects.length} 个项目`,
      encrypted: false
    });
    message.value = '已上传云端快照';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '上传失败（需登录）';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void testConnection();
});
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="t-14 fw-600">
        当前服务器
      </div>
      <div class="t-12 muted mono">
        {{ serverOrigin }}
      </div>
      <div class="row">
        <span
          v-if="status === 'ok'"
          class="chip chip--success"
        >在线</span>
        <span
          v-else-if="status === 'offline'"
          class="chip"
        >离线</span>
        <span
          v-else
          class="chip"
        >检查中</span>
      </div>
      <div class="row">
        <button
          class="btn btn--sm"
          type="button"
          :disabled="loading"
          @click="testConnection"
        >
          <RefreshCw :size="14" />
          测试连接
        </button>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          :disabled="loading"
          @click="uploadSnapshot"
        >
          上传云端快照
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
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        同步说明
      </div>
      <div class="t-12 muted">
        本机数据为权威来源；云端仅保存手动上传的快照。导出/导入本地备份请前往「存储与离线数据」。
      </div>
    </article>
  </section>
</template>
