<script setup lang="ts">
/**
 * 消息中心：展示后端 retrosyn.Message 站内消息（需登录云端账号，仅服务器模式）。
 * - 列表 / 仅看未读 / 标记已读 / 全部已读 / 删除
 * - 积分到账、运营通知等通过这里与全屏公告双通道触达
 */
import { computed, onMounted, ref } from 'vue';
import { Bell, CheckCheck, RefreshCw, Trash2 } from '@lucide/vue';
import {
  deleteMessage,
  getMessages,
  markAllMessagesRead,
  markMessageRead,
  type MessageItem
} from '@/api/retrosyn';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const items = ref<MessageItem[]>([]);
const unread = ref(0);
const total = ref(0);
const loading = ref(false);
const error = ref('');
const notice = ref('');
const unreadOnly = ref(false);
const expanded = ref('');

const isLoggedIn = computed(() => Boolean(auth.me?.user));

function formatTime(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const res = await getMessages({ limit: 100, unread: unreadOnly.value });
    items.value = res.items;
    unread.value = res.unread;
    total.value = res.total;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载消息失败（需登录云端账号）';
  } finally {
    loading.value = false;
  }
}

function toggle(item: MessageItem): void {
  expanded.value = expanded.value === item.publicId ? '' : item.publicId;
  if (!item.readAt) void markRead(item);
}

async function markRead(item: MessageItem): Promise<void> {
  try {
    await markMessageRead(item.publicId);
    item.readAt = new Date().toISOString();
    unread.value = Math.max(0, unread.value - 1);
  } catch (err) {
    notice.value = err instanceof Error ? err.message : '标记已读失败';
  }
}

async function markAll(): Promise<void> {
  try {
    await markAllMessagesRead();
    items.value = items.value.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() }));
    unread.value = 0;
    notice.value = '已全部标记为已读';
  } catch (err) {
    notice.value = err instanceof Error ? err.message : '全部已读失败';
  }
}

async function remove(item: MessageItem): Promise<void> {
  if (!window.confirm(`确认删除消息「${item.title}」？`)) return;
  try {
    await deleteMessage(item.publicId);
    items.value = items.value.filter(it => it.publicId !== item.publicId);
    total.value = Math.max(0, total.value - 1);
    if (!item.readAt) unread.value = Math.max(0, unread.value - 1);
    if (expanded.value === item.publicId) expanded.value = '';
  } catch (err) {
    notice.value = err instanceof Error ? err.message : '删除失败';
  }
}

onMounted(() => void load());
</script>

<template>
  <section class="page messages-page">
    <div class="card stack-sm">
      <div class="row row--between row--wrap">
        <div class="stack-sm" style="gap: 4px">
          <h2 class="t-18 fw-600">消息中心</h2>
          <p class="t-12 muted">
            积分到账、活动与系统通知会出现在这里，并以全屏公告弹窗提醒。
          </p>
        </div>
        <div class="row">
          <button class="btn btn--ghost btn--sm" type="button" :disabled="loading" @click="load">
            <RefreshCw :size="14" />
            刷新
          </button>
          <button class="btn btn--ghost btn--sm" type="button" :disabled="unread === 0" @click="markAll">
            <CheckCheck :size="14" />
            全部已读
          </button>
        </div>
      </div>
      <div class="row row--between">
        <div class="row">
          <label class="row t-12 muted" style="gap: 6px; cursor: pointer">
            <input v-model="unreadOnly" type="checkbox" @change="load" />
            仅看未读
          </label>
          <span v-if="unread > 0" class="chip chip--primary">未读 {{ unread }}</span>
          <span class="t-12 muted">共 {{ total }} 条</span>
        </div>
        <span v-if="!isLoggedIn" class="t-12 muted">未登录时可能无法加载云端消息</span>
      </div>
      <div v-if="error" class="error-text">{{ error }}</div>
      <div v-if="notice" class="success-text">{{ notice }}</div>
    </div>

    <div v-if="loading && items.length === 0" class="card empty-state">加载中…</div>
    <div v-else-if="items.length === 0" class="card empty-state">
      {{ unreadOnly ? '暂无未读消息' : '暂无消息' }}
    </div>
    <ul v-else class="msg-list">
      <li v-for="item in items" :key="item.publicId" class="card msg-item" :class="{ 'msg-item--unread': !item.readAt }">
        <div class="row row--between row--wrap" style="gap: 8px">
          <button class="msg-item__head" type="button" @click="toggle(item)">
            <Bell :size="15" :class="{ 'msg-dot': !item.readAt }" />
            <span class="t-14 fw-600 ellipsis">{{ item.title }}</span>
            <span v-if="!item.readAt" class="chip chip--primary">未读</span>
          </button>
          <div class="row" style="gap: 6px">
            <span class="t-12 muted">{{ formatTime(item.createdAt) }}</span>
            <button v-if="!item.readAt" class="btn btn--ghost btn--sm" type="button" @click="markRead(item)">
              标记已读
            </button>
            <button class="btn btn--ghost btn--sm" type="button" aria-label="删除消息" @click="remove(item)">
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
        <p v-if="expanded === item.publicId" class="msg-item__body t-13">{{ item.body || '（无正文）' }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.messages-page {
  padding-bottom: 24px;
}
.msg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.msg-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
}
.msg-item--unread {
  border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
}
.msg-item__head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  text-align: left;
}
.msg-item__head .ellipsis {
  max-width: min(60vw, 520px);
}
.msg-dot {
  color: var(--accent);
  flex: none;
}
.msg-item__body {
  margin: 0;
  padding-top: 8px;
  border-top: 1px solid var(--border);
  color: var(--text-muted);
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
