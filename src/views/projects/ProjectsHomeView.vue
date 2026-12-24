<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Plus, Star } from '@lucide/vue';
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
  () => route.query.new,
  val => {
    if (val === '1') {
      showCreate.value = true;
      void router.replace({ name: 'projects' });
    }
  },
  { immediate: true }
);

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <div class="toolbar">
      <div class="filter-bar">
        <button
          v-for="chip in filterChips"
          :key="chip.key"
          class="filter-pill"
          :class="{ 'is-active': filter === chip.key }"
          type="button"
          @click="filter = chip.key"
        >
          {{ chip.label }}
        </button>
      </div>
      <select
        v-model="sortBy"
        class="select sort-select"
        aria-label="排序方式"
      >
        <option value="updated">
          按更新时间
        </option>
        <option value="name">
          按名称
        </option>
        <option value="routes">
          按路线数
        </option>
      </select>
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
        @click="showCreate = true"
      >
        <Plus :size="14" />
        创建第一个项目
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
            <strong class="project-card__title">{{ project.targetName || project.name }}</strong>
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

    <NewProjectSheet
      :open="showCreate"
      @close="showCreate = false"
      @created="onCreated"
    />
  </section>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.filter-pill {
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--rs-border);
  border-radius: 999px;
  background: var(--rs-surface);
  color: var(--rs-muted);
  font-size: var(--rs-font-caption);
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.filter-pill:hover {
  border-color: var(--rs-border-strong);
  color: var(--rs-text);
}

.filter-pill.is-active {
  border-color: transparent;
  background: var(--rs-primary);
  color: #fff;
}

.sort-select {
  width: auto;
  min-height: 34px;
  padding: 4px 10px;
  font-size: var(--rs-font-caption);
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
  width: 112px;
  flex-shrink: 0;
}

.project-card__preview :deep(.structure-preview) {
  height: 100%;
  min-height: 96px;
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

@media (max-width: 480px) {
  .project-card {
    flex-direction: column;
  }

  .project-card__preview {
    width: 100%;
  }
}
</style>
