<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Archive,
  ArchiveRestore,
  ArrowDownUp,
  Check,
  CheckCircle2,
  Circle,
  FolderKanban,
  MoreHorizontal,
  Plus,
  Star,
  Trash2,
  X
} from '@lucide/vue';
import NewProjectSheet from '@/components/project/NewProjectSheet.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';
import type { Project } from '@/local/types';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();
const ui = useUiStore();

const showCreate = ref(false);
const filter = ref<'all' | 'active' | 'completed' | 'favorite' | 'archived'>('all');
const sortBy = ref<'updated' | 'name' | 'routes'>('updated');
const drawerOpen = ref(false);

const filterChips = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'completed', label: '已完成' },
  { key: 'favorite', label: '收藏' },
  { key: 'archived', label: '已归档' }
] as const;

const sortOptions = [
  { key: 'updated', label: '按更新时间' },
  { key: 'name', label: '按名称' },
  { key: 'routes', label: '按路线数' }
] as const;

const menuProject = ref<Project | null>(null);
const menuPos = ref({ top: 0, right: 0 });
const zoomProject = ref<Project | null>(null);

function routeCount(projectId: string): number {
  return store.routes.filter(item => item.projectId === projectId).length;
}

const filtered = computed(() => {
  const list = store.projects.filter(item => {
    if (filter.value === 'active') return item.status === 'active';
    if (filter.value === 'completed') return item.status === 'completed';
    if (filter.value === 'favorite') return Boolean(item.favorite);
    if (filter.value === 'archived') return item.status === 'archived';
    return item.status !== 'archived';
  });
  const sorted = [...list];
  if (sortBy.value === 'name') {
    sorted.sort((a, b) => (a.targetName || a.name).localeCompare(b.targetName || b.name, 'zh-CN'));
  } else if (sortBy.value === 'routes') {
    sorted.sort((a, b) => routeCount(b.id) - routeCount(a.id));
  } else {
    sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  return sorted;
});

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, now)) return `今天 ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return `昨天 ${time}`;
  if (date.getFullYear() === now.getFullYear()) return `${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

function openProject(id: string): void {
  void router.push({ name: 'projectDetail', params: { projectId: id } });
}

async function toggleFavorite(project: Project, event: Event): Promise<void> {
  event.stopPropagation();
  await store.updateProject(project.id, { favorite: !project.favorite });
}

function closeMenu(): void {
  menuProject.value = null;
}

function openZoom(project: Project): void {
  zoomProject.value = project;
}

function closeZoom(): void {
  zoomProject.value = null;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    closeZoom();
    closeMenu();
    drawerOpen.value = false;
  }
}

function openMenu(project: Project, event: Event): void {
  event.stopPropagation();
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const menuHeight = 144;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUp = spaceBelow < menuHeight + 12 && rect.top > spaceBelow;
  menuProject.value = project;
  menuPos.value = {
    top: openUp ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6,
    right: Math.max(8, window.innerWidth - rect.right)
  };
}

async function setStatus(project: Project, status: string): Promise<void> {
  closeMenu();
  await store.updateProject(project.id, { status });
}

async function toggleArchive(project: Project): Promise<void> {
  await setStatus(project, project.status === 'archived' ? 'active' : 'archived');
}

async function toggleCompleted(project: Project): Promise<void> {
  await setStatus(project, project.status === 'completed' ? 'active' : 'completed');
}

async function removeProject(project: Project): Promise<void> {
  closeMenu();
  if (!window.confirm(`确认删除项目「${project.name || project.targetName}」及其路线/步骤/实验？`)) {
    return;
  }
  await store.deleteProject(project.id);
}

async function onCreated(project: Project, createRoute: boolean): Promise<void> {
  showCreate.value = false;
  if (createRoute) {
    const newRoute = await store.createRoute(project.id, '路线 1');
    void router.push({
      name: 'routeDetail',
      params: { projectId: project.id, routeId: newRoute.id }
    });
    return;
  }
  openProject(project.id);
}

watch(
  () => ui.newProjectTick,
  () => {
    showCreate.value = true;
  }
);

onMounted(async () => {
  window.addEventListener('scroll', closeMenu, true);
  window.addEventListener('resize', closeMenu);
  window.addEventListener('keydown', onKeydown);
  await store.init();
  // 先完成初始化再写入演示数据，避免 init() 的异步结果覆盖 seedDemo()
  if (route.query.demo === '1') {
    await store.seedDemo();
    void router.replace({ name: 'projects' });
  }
});

onUnmounted(() => {
  window.removeEventListener('scroll', closeMenu, true);
  window.removeEventListener('resize', closeMenu);
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <section class="page">
    <div class="filter-bar">
      <div class="chips-row filter-chips">
        <button
          v-for="item in filterChips"
          :key="item.key"
          class="chip filter-chip"
          :class="{ 'is-active': filter === item.key }"
          type="button"
          @click="filter = item.key"
        >
          {{ item.label }}
        </button>
      </div>

      <button
        class="sort-trigger"
        type="button"
        aria-label="排序方式"
        @click="drawerOpen = true"
      >
        <ArrowDownUp :size="15" />
      </button>

      <select
        v-model="sortBy"
        class="select filter-bar__sort"
        aria-label="排序方式"
      >
        <option
          v-for="item in sortOptions"
          :key="item.key"
          :value="item.key"
        >
          {{ item.label }}
        </option>
      </select>

      <button
        class="btn btn--primary btn--sm filter-bar__create"
        type="button"
        @click="showCreate = true"
      >
        <Plus :size="14" />
        新建项目
      </button>
    </div>

    <div
      v-if="filtered.length === 0"
      class="empty"
    >
      <div class="empty-illustration">
        <FolderKanban
          :size="30"
          :stroke-width="1.4"
        />
      </div>
      <div class="empty-title">
        {{ filter === 'all' ? '还没有合成项目' : '当前筛选下没有匹配的项目' }}
      </div>
      <div class="empty-hint">
        {{ filter === 'all' ? '从一个目标产物的结构式开始，建立你的第一条合成路线。' : '试试切换筛选条件，或新建一个项目。' }}
      </div>
      <div
        class="row row--wrap"
        style="justify-content: center"
      >
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="showCreate = true"
        >
          <Plus :size="14" />
          新建项目
        </button>
        <button
          v-if="filter === 'all'"
          class="btn btn--sm"
          type="button"
          @click="store.seedDemo()"
        >
          载入预览数据
        </button>
      </div>
    </div>

    <div
      v-else-if="ui.projectView === 'list'"
      class="project-list"
    >
      <article
        v-for="project in filtered"
        :key="project.id"
        class="project-row"
        role="button"
        tabindex="0"
        @click="openProject(project.id)"
        @keyup.enter="openProject(project.id)"
      >
        <button
          class="project-row__structure"
          type="button"
          aria-label="放大结构式"
          @click.stop="openZoom(project)"
        >
          <StructurePreview
            :smiles="project.targetSmiles"
            crisp
          />
        </button>
        <div class="project-row__text">
          <strong class="project-row__name">{{ project.name || project.targetName }}</strong>
          <span class="project-row__time">更新于 {{ formatUpdated(project.updatedAt) }}</span>
        </div>
        <div class="project-row__actions">
          <button
            class="fav-btn"
            :class="{ 'is-fav': project.favorite }"
            type="button"
            :aria-label="project.favorite ? '取消收藏' : '收藏'"
            @click="toggleFavorite(project, $event)"
          >
            <Star
              :size="18"
              :fill="project.favorite ? 'currentColor' : 'none'"
            />
          </button>
          <button
            class="card-more-btn card-more-btn--inline"
            type="button"
            aria-label="更多操作"
            @click="openMenu(project, $event)"
          >
            <MoreHorizontal :size="18" />
          </button>
        </div>
      </article>
    </div>

    <div
      v-else
      class="project-grid"
    >
      <article
        v-for="project in filtered"
        :key="project.id"
        class="project-card"
        role="button"
        tabindex="0"
        @click="openProject(project.id)"
        @keyup.enter="openProject(project.id)"
      >
        <div class="project-card__canvas">
          <button
            class="project-card__structure-btn"
            type="button"
            aria-label="放大结构式"
            @click.stop="openZoom(project)"
          >
            <StructurePreview
              :smiles="project.targetSmiles"
              crisp
            />
          </button>
          <button
            class="card-more-btn"
            type="button"
            aria-label="更多操作"
            @click="openMenu(project, $event)"
          >
            <MoreHorizontal :size="18" />
          </button>
        </div>
        <div class="project-card__footer">
          <div class="project-card__text">
            <strong class="project-card__name">{{ project.name || project.targetName }}</strong>
            <span class="project-card__time">更新于 {{ formatUpdated(project.updatedAt) }}</span>
          </div>
          <button
            class="fav-btn"
            :class="{ 'is-fav': project.favorite }"
            type="button"
            :aria-label="project.favorite ? '取消收藏' : '收藏'"
            @click="toggleFavorite(project, $event)"
          >
            <Star
              :size="18"
              :fill="project.favorite ? 'currentColor' : 'none'"
            />
          </button>
        </div>
      </article>
    </div>

    <Teleport to="body">
      <template v-if="menuProject">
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
            @click="toggleArchive(menuProject)"
          >
            <Archive
              v-if="menuProject.status !== 'archived'"
              :size="16"
            />
            <ArchiveRestore
              v-else
              :size="16"
            />
            <span>{{ menuProject.status === 'archived' ? '取消归档' : '归档项目' }}</span>
          </button>
          <button
            class="card-menu__item"
            type="button"
            role="menuitem"
            @click="toggleCompleted(menuProject)"
          >
            <CheckCircle2
              v-if="menuProject.status !== 'completed'"
              :size="16"
            />
            <Circle
              v-else
              :size="16"
            />
            <span>{{ menuProject.status === 'completed' ? '恢复进行中' : '标记已完成' }}</span>
          </button>
          <div class="card-menu__divider" />
          <button
            class="card-menu__item card-menu__item--danger"
            type="button"
            role="menuitem"
            @click="removeProject(menuProject)"
          >
            <Trash2 :size="16" />
            <span>删除项目</span>
          </button>
        </div>
      </template>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="zoomProject"
        class="zoom-layer"
        @click.self="closeZoom"
      >
        <div
          class="zoom-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="结构式放大预览"
        >
          <header class="row row--between zoom-dialog__head">
            <strong class="zoom-dialog__title">{{ zoomProject.name || zoomProject.targetName }}</strong>
            <button
              class="drawer-close"
              type="button"
              aria-label="关闭预览"
              @click="closeZoom"
            >
              <X
                :size="18"
                :stroke-width="1.6"
              />
            </button>
          </header>
          <div class="zoom-dialog__body">
            <StructurePreview
              :smiles="zoomProject.targetSmiles"
              crisp
            />
          </div>
          <div class="zoom-dialog__foot mono muted">
            {{ zoomProject.targetSmiles }}
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="drawerOpen"
        class="filter-layer"
      >
        <div class="filter-drawer-shell">
          <div
            class="filter-drawer-backdrop"
            @click="drawerOpen = false"
          />
          <aside
            class="filter-drawer"
            role="dialog"
            aria-label="排序方式"
          >
            <header class="row row--between filter-drawer__head">
              <strong class="t-16 fw-600">排序</strong>
              <button
                class="drawer-close"
                type="button"
                aria-label="关闭排序"
                @click="drawerOpen = false"
              >
                <X
                  :size="18"
                  :stroke-width="1.6"
                />
              </button>
            </header>

            <div class="filter-group">
              <div class="t-12 muted filter-group__title">
                排序方式
              </div>
              <button
                v-for="item in sortOptions"
                :key="item.key"
                class="filter-option"
                :class="{ 'is-active': sortBy === item.key }"
                type="button"
                @click="sortBy = item.key"
              >
                <span>{{ item.label }}</span>
                <Check
                  v-if="sortBy === item.key"
                  :size="16"
                  :stroke-width="2"
                />
              </button>
            </div>

            <div class="filter-drawer__footer">
              <button
                class="btn"
                type="button"
                @click="sortBy = 'updated'"
              >
                重置
              </button>
              <button
                class="btn btn--primary"
                type="button"
                @click="drawerOpen = false"
              >
                完成
              </button>
            </div>
          </aside>
        </div>
      </div>
    </Teleport>

    <NewProjectSheet
      :open="showCreate"
      @close="showCreate = false"
      @created="onCreated"
    />
  </section>
</template>

<style scoped>
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.filter-chips {
  flex: 1;
  min-width: 0;
}

.filter-chip.is-active {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.sort-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text-muted);
  cursor: pointer;
  flex-shrink: 0;
}

.sort-trigger:active {
  transform: scale(0.95);
}

.filter-bar__sort,
.filter-bar__create {
  display: none;
}

.empty-illustration {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 18px;
  background: var(--accent-soft);
  color: var(--accent);
}

.empty-title {
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
}

.empty-hint {
  max-width: 360px;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.5;
}

.project-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

.project-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 76px;
  padding: 8px 10px 8px 8px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.project-row:last-child {
  border-bottom: 0;
}

.project-row:hover {
  background: var(--surface-subtle);
}

.project-row__structure {
  display: block;
  width: 92px;
  height: 60px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--chem-bg);
  overflow: hidden;
  cursor: zoom-in;
  flex-shrink: 0;
}

.project-row__structure :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 4px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.project-row__structure :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.project-row__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.project-row__name {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-row__time {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.project-row__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.card-more-btn.card-more-btn--inline {
  position: static;
  width: 34px;
  height: 34px;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.card-more-btn.card-more-btn--inline:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.zoom-layer {
  position: fixed;
  inset: 0;
  z-index: 95;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  animation: filter-fade 0.16s ease;
}

.zoom-dialog {
  width: min(480px, 100%);
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
  animation: menu-pop 0.18s ease;
}

.zoom-dialog__head {
  padding: 12px 14px 12px 18px;
  border-bottom: 1px solid var(--border);
}

.zoom-dialog__title {
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zoom-dialog__body {
  padding: 16px;
  background: var(--chem-bg);
}

.zoom-dialog__body :deep(.structure-preview) {
  min-height: 240px;
  max-height: 320px;
  border: 0;
  background: transparent;
}

.zoom-dialog__foot {
  padding: 0 18px 14px;
  font-size: 12px;
  word-break: break-all;
}

.project-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.project-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.14s ease;
}

.project-card:active {
  transform: scale(0.985);
}

.project-card__canvas {
  position: relative;
  height: 164px;
  background: var(--chem-bg);
}

.project-card__structure-btn {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: zoom-in;
}

.project-card__canvas :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 14px 16px 10px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.project-card__canvas :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.card-more-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--glass-strong);
  color: var(--text-muted);
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  cursor: pointer;
  transition: color 0.14s ease;
}

.card-more-btn:hover {
  color: var(--text);
}

.project-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 56px;
  padding: 8px 10px 8px 14px;
  border-top: 1px solid var(--border);
}

.project-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.project-card__name {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-card__time {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.fav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    color 0.14s ease,
    background-color 0.14s ease;
}

.fav-btn:hover {
  background: var(--surface-subtle);
  color: var(--rs-warning);
}

.fav-btn.is-fav {
  color: var(--rs-warning);
}

.card-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 89;
}

.card-menu {
  position: fixed;
  z-index: 90;
  width: 168px;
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

.filter-layer {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  justify-content: center;
}

.filter-drawer-shell {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.filter-drawer-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  animation: filter-fade 0.2s ease;
}

.filter-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(320px, 86%);
  padding: calc(var(--safe-top) + 8px) 16px calc(var(--safe-bottom) + 16px);
  overflow-y: auto;
  border-left: 1px solid var(--border);
  background: var(--surface);
  box-shadow: var(--shadow-md);
  animation: filter-slide 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
}

.filter-drawer__head {
  min-height: 40px;
}

.drawer-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--glass-strong);
  color: var(--text);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.1s ease;
}

.drawer-close:hover {
  background: var(--surface-subtle);
}

.drawer-close:active {
  transform: scale(0.94);
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-group__title {
  padding: 0 4px 4px;
}

.filter-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.filter-option:hover {
  background: var(--surface-subtle);
}

.filter-option.is-active {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.filter-drawer__footer {
  display: flex;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.filter-drawer__footer .btn {
  flex: 1;
}

@keyframes filter-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes filter-slide {
  from {
    transform: translateX(100%);
  }
  to {
    transform: translateX(0);
  }
}

@media (hover: hover) {
  .project-card:hover {
    border-color: var(--border-strong);
    box-shadow: var(--shadow-md);
    transform: translateY(-1px);
  }
}

@media (min-width: 768px) {
  .filter-bar {
    gap: 12px;
  }

  .sort-trigger {
    display: none;
  }

  .filter-bar__sort {
    display: block;
    width: auto;
    min-width: 136px;
    min-height: 32px;
    padding: 0 10px;
    font-size: 12px;
    flex-shrink: 0;
  }

  .filter-bar__create {
    display: inline-flex;
    flex-shrink: 0;
  }

  .project-row {
    gap: 16px;
    min-height: 84px;
    padding: 10px 16px;
  }

  .project-row__structure {
    width: 132px;
    height: 68px;
  }

  .project-row__text {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .project-row__name {
    flex: 1;
  }

  .project-row__time {
    width: 150px;
    flex-shrink: 0;
    text-align: right;
  }

  .zoom-dialog {
    width: min(560px, 100%);
  }

  .zoom-dialog__body :deep(.structure-preview) {
    min-height: 280px;
    max-height: 380px;
  }

  .project-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .project-card__canvas {
    height: 188px;
  }
}

@media (min-width: 1120px) {
  .project-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .project-card__canvas {
    height: 180px;
  }
}

@media (min-width: 1500px) {
  .project-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
