<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { MoreHorizontal, Pencil, Plus, Search, Trash2 } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { Note } from '@/local/types';

const router = useRouter();
const store = useRetrosynStore();
const keyword = ref('');
const menuNote = ref<Note | null>(null);
const menuPos = ref({ top: 0, right: 0 });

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
  void router.push({ name: 'noteNew' });
}

function openDetail(id: string): void {
  void router.push({ name: 'noteDetail', params: { noteId: id } });
}

function closeMenu(): void {
  menuNote.value = null;
}

function openMenu(note: Note, event: Event): void {
  event.stopPropagation();
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const menuHeight = 94;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUp = spaceBelow < menuHeight + 12 && rect.top > spaceBelow;
  menuNote.value = note;
  menuPos.value = {
    top: openUp ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6,
    right: Math.max(8, window.innerWidth - rect.right)
  };
}

function editNote(note: Note): void {
  closeMenu();
  void router.push({ name: 'noteEdit', params: { noteId: note.id } });
}

async function remove(note: Note): Promise<void> {
  closeMenu();
  if (!window.confirm(`确认删除笔记「${note.title}」？`)) return;
  await store.deleteNote(note.id);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeMenu();
}

onMounted(() => {
  window.addEventListener('scroll', closeMenu, true);
  window.addEventListener('resize', closeMenu);
  window.addEventListener('keydown', onKeydown);
  void store.init();
});

onUnmounted(() => {
  window.removeEventListener('scroll', closeMenu, true);
  window.removeEventListener('resize', closeMenu);
  window.removeEventListener('keydown', onKeydown);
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
      class="notes-list"
    >
      <article
        v-for="note in filtered"
        :key="note.id"
        class="note-row"
        role="button"
        tabindex="0"
        @click="openDetail(note.id)"
        @keyup.enter="openDetail(note.id)"
      >
        <strong class="note-row__title">{{ note.title }}</strong>
        <button
          class="note-row__more"
          type="button"
          aria-label="更多操作"
          @click="openMenu(note, $event)"
        >
          <MoreHorizontal :size="18" />
        </button>
      </article>
    </div>

    <Teleport to="body">
      <template v-if="menuNote">
        <div
          class="card-menu-backdrop"
          @click="closeMenu"
        />
        <div
          class="card-menu"
          :style="{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }"
          role="menu"
        >
          <button
            class="card-menu__item"
            type="button"
            role="menuitem"
            @click="editNote(menuNote)"
          >
            <Pencil :size="16" />
            <span>编辑笔记</span>
          </button>
          <div class="card-menu__divider" />
          <button
            class="card-menu__item card-menu__item--danger"
            type="button"
            role="menuitem"
            @click="remove(menuNote)"
          >
            <Trash2 :size="16" />
            <span>删除笔记</span>
          </button>
        </div>
      </template>
    </Teleport>
  </section>
</template>

<style scoped>
.notes-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

.note-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 10px 8px 14px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.note-row:last-child {
  border-bottom: 0;
}

.note-row:hover {
  background: var(--surface-subtle);
}

.note-row__title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-row__more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  flex-shrink: 0;
}

.note-row__more:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.card-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 89;
}

.card-menu {
  position: fixed;
  z-index: 90;
  width: 152px;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(24px) saturate(170%);
  -webkit-backdrop-filter: blur(24px) saturate(170%);
  animation: menu-pop 0.14s ease;
}

.card-menu__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.card-menu__item:hover {
  background: var(--surface-subtle);
}

.card-menu__item--danger {
  color: var(--danger);
}

.card-menu__divider {
  height: 1px;
  margin: 4px 6px;
  background: var(--border);
}

@keyframes menu-pop {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>
