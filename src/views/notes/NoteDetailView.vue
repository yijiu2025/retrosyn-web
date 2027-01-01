<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Pencil, Trash2 } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { Note } from '@/local/types';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const noteId = computed(() => String(route.params.noteId || ''));
const ready = ref(false);
const note = computed<Note | undefined>(() => store.notes.find(item => item.id === noteId.value));

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function edit(): void {
  void router.push({ name: 'noteEdit', params: { noteId: noteId.value } });
}

async function remove(): Promise<void> {
  if (!note.value) return;
  if (!window.confirm(`确认删除笔记「${note.value.title}」？`)) return;
  await store.deleteNote(note.value.id);
  void router.push({ name: 'notes' });
}

watch(
  noteId,
  async () => {
    await store.init();
    ready.value = true;
  },
  { immediate: true }
);
</script>

<template>
  <section class="page detail-page">
    <div
      v-if="ready && !note"
      class="empty"
    >
      笔记不存在或已删除
    </div>

    <article
      v-else-if="note"
      class="glass-card detail-card stack"
    >
      <header class="detail-head">
        <div class="detail-head__meta">
          <h1 class="detail-title">
            {{ note.title }}
          </h1>
          <span class="caption">更新于 {{ formatUpdated(note.updatedAt) }}</span>
        </div>
        <div class="row">
          <button
            class="btn btn--sm"
            type="button"
            @click="edit"
          >
            <Pencil :size="14" />
            编辑
          </button>
          <button
            class="btn btn--ghost btn--sm btn--danger"
            type="button"
            aria-label="删除笔记"
            @click="remove"
          >
            <Trash2 :size="15" />
          </button>
        </div>
      </header>

      <div
        v-if="note.tags.length"
        class="row row--wrap"
      >
        <span
          v-for="tag in note.tags"
          :key="tag"
          class="chip chip--primary"
        >#{{ tag }}</span>
      </div>

      <div class="pre detail-content">
        {{ note.contentMd || '暂无正文' }}
      </div>
    </article>
  </section>
</template>

<style scoped>
.detail-page {
  max-width: 880px;
}

.detail-card {
  padding: 20px;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.detail-head__meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.detail-head .row {
  flex-shrink: 0;
}

.detail-head .btn {
  white-space: nowrap;
}

.detail-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  word-break: break-word;
}

.detail-content {
  padding-top: 12px;
  border-top: 1px solid var(--border);
  color: var(--text);
  line-height: 1.7;
  white-space: pre-wrap;
}
</style>
