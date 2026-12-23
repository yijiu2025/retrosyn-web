<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Plus, Search, Trash2 } from '@lucide/vue';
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

async function remove(id: string): Promise<void> {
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
    <header class="row row--between">
      <div>
        <h1 style="margin: 0; font-size: var(--rs-font-heading)">
          笔记
        </h1>
        <div class="caption">
          经验总结与实验心得，保存在本机
        </div>
      </div>
      <button
        class="btn btn--primary"
        type="button"
        @click="startCreate"
      >
        <Plus :size="16" />
        新建笔记
      </button>
    </header>

    <div
      class="row glass-card"
      style="padding: 8px"
    >
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="input"
        style="border: 0; box-shadow: none; min-height: 32px"
        placeholder="搜索标题、正文或标签"
      >
    </div>

    <form
      v-if="showEditor"
      class="glass-card stack"
      @submit.prevent="save"
    >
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
      {{ keyword ? '没有匹配的笔记' : '还没有笔记' }}
    </div>
    <div
      v-else
      class="stack"
    >
      <article
        v-for="note in filtered"
        :key="note.id"
        class="glass-card stack"
        style="gap: 8px"
      >
        <div class="row row--between">
          <button
            class="btn btn--ghost btn--sm"
            style="font-weight: 600; font-size: 16px; padding: 0"
            type="button"
            @click="startEdit(note.id)"
          >
            {{ note.title }}
          </button>
          <button
            class="btn btn--ghost btn--sm btn--danger"
            type="button"
            aria-label="删除笔记"
            @click="remove(note.id)"
          >
            <Trash2 :size="14" />
          </button>
        </div>
        <p class="note-content">
          {{ note.contentMd }}
        </p>
        <div class="row row--wrap">
          <span
            v-for="tag in note.tags"
            :key="tag"
            class="chip"
          >#{{ tag }}</span>
          <span class="caption">{{ new Date(note.updatedAt).toLocaleString() }}</span>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.note-content {
  margin: 0;
  white-space: pre-wrap;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
