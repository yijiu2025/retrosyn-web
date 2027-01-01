<script setup lang="ts">
/**
 * 管理后台公告展示：仅「通过服务器模式」生效。
 * - popup / forcePopup：全屏弹窗，用户确认后记录已读
 * - normal / critical：顶部可关闭横幅
 * 已读记录保存在本机 localStorage，不与服务器同步，也不上传用户数据。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { getAnnouncements, type AnnouncementItem } from '@/api/retrosyn';
import { modelSettings } from '@/local/model-settings';

const SEEN_KEY = 'retrosyn:announcements:seen:v1';

function loadSeen(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function markSeen(publicId: string): void {
  const seen = loadSeen();
  seen.add(publicId);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-200)));
  } catch {
    // 忽略隐私模式存储异常
  }
}

const announcements = ref<AnnouncementItem[]>([]);
const seen = ref<Set<string>>(loadSeen());

const popupItem = computed<AnnouncementItem | null>(() => {
  return announcements.value.find(a => (a.tier === 'popup' || a.forcePopup) && !seen.value.has(a.publicId)) || null;
});

const banners = computed<AnnouncementItem[]>(() => {
  return announcements.value.filter(a => a.tier !== 'popup' && !a.forcePopup && !seen.value.has(a.publicId));
});

async function load(): Promise<void> {
  if (modelSettings.value.mode !== 'server') {
    announcements.value = [];
    return;
  }
  try {
    announcements.value = await getAnnouncements();
  } catch {
    announcements.value = [];
  }
}

function dismiss(item: AnnouncementItem): void {
  markSeen(item.publicId);
  seen.value = loadSeen();
}

const levelColor: Record<string, string> = {
  info: 'var(--accent)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)'
};

onMounted(() => void load());
watch(() => modelSettings.value.mode, () => void load());
</script>

<template>
  <div v-if="announcements.length" class="ann-root">
    <div v-for="item in banners" :key="item.publicId" class="ann-banner" :style="{ borderLeftColor: levelColor[item.level] || 'var(--accent)' }">
      <div class="ann-banner__body">
        <strong>{{ item.title }}</strong>
        <span>{{ item.content }}</span>
      </div>
      <button type="button" class="ann-close" @click="dismiss(item)">知道了</button>
    </div>

    <div v-if="popupItem" class="ann-mask" role="dialog" aria-modal="true" :aria-label="popupItem.title">
      <div class="ann-dialog" :style="{ borderTopColor: levelColor[popupItem.level] || 'var(--accent)' }">
        <div class="ann-dialog__tag">系统公告</div>
        <h3 class="ann-dialog__title">{{ popupItem.title }}</h3>
        <p class="ann-dialog__content">{{ popupItem.content }}</p>
        <div class="ann-dialog__actions">
          <button type="button" class="ann-btn" @click="dismiss(popupItem)">我知道了</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ann-root {
  position: relative;
  z-index: 60;
}
.ann-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-left: 3px solid var(--accent);
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  font-size: 13px;
}
.ann-banner__body {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--text);
}
.ann-banner__body span {
  color: var(--text-muted);
}
.ann-close {
  flex: none;
  padding: 5px 10px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--surface-subtle);
  color: var(--text);
  font-size: 12px;
  cursor: pointer;
}
.ann-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.55);
}
.ann-dialog {
  width: min(460px, 100%);
  padding: 22px 24px;
  border: 1px solid var(--border);
  border-top: 4px solid var(--accent);
  border-radius: 14px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}
.ann-dialog__tag {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.ann-dialog__title {
  margin: 8px 0 12px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}
.ann-dialog__content {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
}
.ann-dialog__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}
.ann-btn {
  padding: 8px 18px;
  border: 0;
  border-radius: 8px;
  background: var(--accent);
  color: var(--accent-contrast);
  font-size: 13px;
  cursor: pointer;
}
</style>
