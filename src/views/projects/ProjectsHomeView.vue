<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Check, SlidersHorizontal, Star, X } from '@lucide/vue';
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

const drawerOpen = ref(false);
const currentFilterLabel = computed(
  () => filterChips.find(item => item.key === filter.value)?.label || '全部'
);

function routeCount(projectId: string): number {
  return store.routes.filter(item => item.projectId === projectId).length;
}

function stepCount(projectId: string): number {
  return store.steps.filter(item => item.projectId === projectId).length;
}

function experimentCount(projectId: string): number {
  return store.experiments.filter(item => item.projectId === projectId).length;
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

function openProject(id: string): void {
  void router.push({ name: 'projectDetail', params: { projectId: id } });
}

async function toggleFavorite(project: Project, event: Event): Promise<void> {
  event.stopPropagation();
  await store.updateProject(project.id, { favorite: !project.favorite });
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

watch(
  () => route.query.demo,
  async val => {
    if (val === '1') {
      await store.seedDemo();
      void router.replace({ name: 'projects' });
    }
  },
  { immediate: true }
);

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <div class="filter-row">
      <span
        v-if="filter !== 'all'"
        class="chip chip--primary"
      >{{ currentFilterLabel }}</span>
      <button
        class="btn btn--sm filter-trigger"
        :class="{ 'btn--primary': filter !== 'all' }"
        type="button"
        @click="drawerOpen = true"
      >
        <SlidersHorizontal :size="14" />
        筛选
      </button>
    </div>

    <div
      v-if="filtered.length === 0"
      class="empty"
    >
      <div>{{ filter === 'all' ? '还没有合成项目' : '当前筛选下没有匹配的项目' }}</div>
      <button
        v-if="filter === 'all'"
        class="btn btn--primary btn--sm"
        type="button"
        @click="store.seedDemo()"
      >
        载入预览数据
      </button>
    </div>

    <div
      v-else
      class="project-grid"
    >
      <article
        v-for="project in filtered"
        :key="project.id"
        class="list-card project-card"
        role="button"
        tabindex="0"
        @click="openProject(project.id)"
        @keyup.enter="openProject(project.id)"
      >
        <div class="project-card__preview">
          <StructurePreview
            :smiles="project.targetSmiles"
            compact
          />
        </div>
        <div class="project-card__body">
          <div class="row row--between">
            <strong class="project-card__title">{{ project.name || project.targetName }}</strong>
            <button
              class="fav-btn"
              :class="{ 'is-fav': project.favorite }"
              type="button"
              :aria-label="project.favorite ? '取消收藏' : '收藏'"
              @click="toggleFavorite(project, $event)"
            >
              <Star
                :size="16"
                :fill="project.favorite ? 'currentColor' : 'none'"
              />
            </button>
          </div>
          <span class="mono muted project-card__smiles">{{ project.targetSmiles }}</span>
          <div class="row row--wrap">
            <span
              v-if="project.formula"
              class="chip"
            >{{ project.formula }}</span>
            <span
              v-if="project.molecularWeight"
              class="chip"
            >MW {{ project.molecularWeight }}</span>
            <span class="chip chip--primary">{{ routeCount(project.id) }} 路线</span>
            <span class="chip">{{ stepCount(project.id) }} 步骤</span>
            <span class="chip">{{ experimentCount(project.id) }} 实验</span>
          </div>
          <span class="caption">更新于 {{ new Date(project.updatedAt).toLocaleString() }}</span>
        </div>
      </article>
    </div>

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
            aria-label="筛选与排序"
          >
            <header class="row row--between filter-drawer__head">
              <strong class="t-16 fw-600">筛选</strong>
              <button
                class="icon-btn glass-circle"
                type="button"
                aria-label="关闭筛选"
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
                状态
              </div>
              <button
                v-for="item in filterChips"
                :key="item.key"
                class="filter-option"
                :class="{ 'is-active': filter === item.key }"
                type="button"
                @click="filter = item.key"
              >
                <span>{{ item.label }}</span>
                <Check
                  v-if="filter === item.key"
                  :size="16"
                  :stroke-width="2"
                />
              </button>
            </div>

            <div class="filter-group">
              <div class="t-12 muted filter-group__title">
                排序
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
                @click="filter = 'all'; sortBy = 'updated'"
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
.filter-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.filter-trigger {
  flex-shrink: 0;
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
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    border-color 0.14s ease;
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

.project-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.project-card {
  align-items: stretch;
}

.project-card__preview {
  width: 88px;
  height: 64px;
  flex-shrink: 0;
}

.project-card__preview :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border-radius: 12px;
}

.project-card__preview :deep(.structure-preview__img) {
  max-height: 56px;
}

.project-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.project-card__title {
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-card__smiles {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.fav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--rs-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    color 0.14s ease,
    background-color 0.14s ease;
}

.fav-btn:hover {
  background: var(--rs-surface-2);
  color: var(--rs-warning);
}

.fav-btn.is-fav {
  color: var(--rs-warning);
}

@media (min-width: 720px) {
  .project-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1120px) {
  .project-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

</style>
