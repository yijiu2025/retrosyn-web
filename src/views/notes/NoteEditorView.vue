<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useRetrosynStore } from '@/stores/retrosyn';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const noteId = computed(() => (route.params.noteId ? String(route.params.noteId) : ''));
const isEdit = computed(() => Boolean(noteId.value));
const ready = ref(false);
const notFound = ref(false);
const title = ref('');
const contentMd = ref('');
const tagsText = ref('');

async function load(): Promise<void> {
  await store.init();
  ready.value = true;
  if (!noteId.value) {
    notFound.value = false;
    return;
  }
  const note = store.notes.find(item => item.id === noteId.value);
  if (!note) {
    notFound.value = true;
    return;
  }
  title.value = note.title;
  contentMd.value = note.contentMd;
  tagsText.value = note.tags.join(', ');
}

function cancel(): void {
  if (isEdit.value) {
    void router.push({ name: 'noteDetail', params: { noteId: noteId.value } });
    return;
  }
  void router.push({ name: 'notes' });
}

async function save(): Promise<void> {
  if (!title.value.trim() && !contentMd.value.trim()) return;
  const saved = await store.saveNote({
    id: noteId.value || undefined,
    title: title.value.trim() || '未命名笔记',
    contentMd: contentMd.value,
    tags: tagsText.value
      .split(/[,，]/)
      .map(tag => tag.trim())
      .filter(Boolean)
  });
  void router.push({ name: 'noteDetail', params: { noteId: saved.id } });
}

watch(noteId, () => {
  void load();
}, { immediate: true });
</script>

<template>
  <section class="page editor-page">
    <div
      v-if="notFound"
      class="empty"
    >
      笔记不存在或已删除
    </div>

    <form
      v-else-if="ready"
      class="glass-card editor-card stack"
      @submit.prevent="save"
    >
      <div class="field">
        <label for="note-title">标题</label>
        <input
          id="note-title"
          v-model="title"
          class="input editor-title"
          placeholder="例如：NaH 投料注意事项"
        >
      </div>

      <div class="field">
        <label for="note-content">正文（Markdown）</label>
        <textarea
          id="note-content"
          v-model="contentMd"
          class="textarea editor-content"
          rows="14"
          placeholder="记录你的经验…"
        />
      </div>

      <div class="field">
        <label for="note-tags">标签（逗号分隔）</label>
        <input
          id="note-tags"
          v-model="tagsText"
          class="input"
          placeholder="投料, 安全"
        >
      </div>

      <div class="editor-actions">
        <button
          class="btn btn--primary"
          type="submit"
        >
          保存
        </button>
        <button
          class="btn"
          type="button"
          @click="cancel"
        >
          取消
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.editor-page {
  max-width: 880px;
}

.editor-card {
  padding: 20px;
}

.editor-title {
  min-height: 46px;
  font-size: 17px;
  font-weight: 600;
}

.editor-content {
  min-height: 320px;
  line-height: 1.6;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

</style>
