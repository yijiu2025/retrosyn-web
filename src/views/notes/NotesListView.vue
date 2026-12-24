<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Pencil, Plus, Search, Trash2 } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';

const store = useRetrosynStore();
const ui = useUiStore();
const keyword = ref('');
const editingId = ref<string | null>(null);
const showEditor = ref(false);
const title = ref('');
const contentMd = ref('');
const tagsText = ref('');

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const list = [...store.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!q) return list;
  return list.filter(note =>
    [note.title, note.contentMd, ...(note.tags || [])].some(value =>
      value.toLowerCase().includes(q)
    )
  );
});

function startCreate(): void {
  editingId.value = null;
  title.value = '';
  contentMd.value = '';
  tagsText.value = '';
  showEditor.value = true;
}

function startEdit(id: string): void {
  const note = store.notes.find(item => item.id === id);
  if (!note) return;
  editingId.value = note.id;
  title.value = note.title;
  contentMd.value = note.contentMd;
  tagsText.value = note.tags.join(', ');
  showEditor.value = true;
}

async function save(): Promise<void> {
  if (!title.value.trim() && !contentMd.value.trim()) return;
  await store.saveNote({
    id: editingId.value || undefined,
    title: title.value || '未命名笔记',
    contentMd: contentMd.value,
    tags: tagsText.value
      .split(/[,，]/)
      .map(tag => tag.trim())
      .filter(Boolean)
  });
  showEditor.value = false;
}

async function remove(id: string, noteTitle: string, event: Event): Promise<void> {
  event.stopPropagation();
  if (!window.confirm(`确认删除笔记「${noteTitle}」？`)) return;
  await store.deleteNote(id);
  if (editingId.value === id) showEditor.value = false;
}

watch(
  () => ui.newNoteTick,
  () => {
    startCreate();
  }
);

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <div class="search-box">
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="search-box__input"
        placeholder="搜索标题、正文或标签"
      >
    </div>

    <form
      v-if="showEditor"
      class="glass-card stack"
      @submit.prevent="save"
    >
      <div class="row row--between">
        <strong>{{ editingId ? '编辑笔记' : '新建笔记' }}</strong>
      </div>
      <div class="field">
        <label>标题</label>
        <input
          v-model="title"
          class="input"
          placeholder="例如：NaH 投料注意事项"
        >
      </div>
      <div class="field">
        <label>正文（Markdown）</label>
        <textarea
          v-model="contentMd"
          class="textarea"
          rows="8"
          placeholder="记录你的经验…"
        />
      </div>
      <div class="field">
        <label>标签（逗号分隔）</label>
        <input
          v-model="tagsText"
          class="input"
          placeholder="投料, 安全"
        >
      </div>
      <div class="row">
        <button
          class="btn btn--primary"
          type="submit"
        >
          保存
        </button>
        <button
          class="btn btn--ghost"
          type="button"
          @click="showEditor = false"
        >
          取消
        </button>
      </div>
    </form>

    <div
      v-if="filtered.length === 0"
      class="empty"
    >
      <div>{{ keyword ? '没有匹配的笔记' : '还没有笔记' }}</div>
      <button
        v-if="!keyword"
        class="btn btn--primary btn--sm"
        type="button"
        @click="startCreate"
      >
        <Plus :size="14" />
        写第一篇笔记
      </button>
    </div>
    <div
      v-else
      class="notes-grid"
    >
      <article
        v-for="note in filtered"
        :key="note.id"
        class="list-card note-card"
        role="button"
        tabindex="0"
        @click="startEdit(note.id)"
        @keyup.enter="startEdit(note.id)"
      >
        <div
          class="stack"
          style="gap: 8px; width: 100%"
        >
          <div class="row row--between">
            <strong class="note-card__title">{{ note.title }}</strong>
            <div class="row">
              <span class="btn btn--ghost btn--sm note-card__edit-hint">
                <Pencil :size="13" />
              </span>
              <button
                class="btn btn--ghost btn--sm btn--danger"
                type="button"
                aria-label="删除笔记"
                @click="remove(note.id, note.title, $event)"
              >
                <Trash2 :size="14" />
              </button>
            </div>
          </div>
          <p class="note-content">
            {{ note.contentMd }}
          </p>
          <div class="row row--between row--wrap">
            <div class="row row--wrap">
              <span
                v-for="tag in note.tags"
                :key="tag"
                class="chip chip--primary"
              >#{{ tag }}</span>
            </div>
            <span class="caption">{{ new Date(note.updatedAt).toLocaleString() }}</span>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.notes-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.note-card {
  align-items: flex-start;
}

.note-card__title {
  font-size: 15px;
  font-weight: 600;
}

.note-card__edit-hint {
  pointer-events: none;
  color: var(--rs-muted);
}

.note-content {
  margin: 0;
  color: var(--rs-text-secondary);
  white-space: pre-wrap;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@media (min-width: 720px) {
  .notes-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
