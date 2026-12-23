<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Plus, Search, Star } from '@lucide/vue';
import NewProjectSheet from '@/components/project/NewProjectSheet.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { Project } from '@/local/types';

const router = useRouter();
const store = useRetrosynStore();

const keyword = ref('');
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
  return store.routes.filter(route => route.projectId === projectId).length;
}

function stepCount(projectId: string): number {
  return store.steps.filter(step => step.projectId === projectId).length;
}

function experimentCount(projectId: string): number {
  return store.experiments.filter(exp => exp.projectId === projectId).length;
}

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  let list = store.projects.filter(item => {
    if (filter.value === 'active') return item.status === 'active';
    if (filter.value === 'completed') return item.status === 'completed';
    if (filter.value === 'favorite') return Boolean(item.favorite);
    if (filter.value === 'archived') return item.status === 'archived';
    return item.status !== 'archived';
  });
  if (q) {
    list = list.filter(item =>
      [item.name, item.targetName, item.targetSmiles, item.targetCas, item.formula]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(q))
    );
  }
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
  if (createRoute) {
    const route = await store.createRoute(project.id, '路线 1');
    void router.push({
      name: 'routeDetail',
      params: { projectId: project.id, routeId: route.id }
    });
    return;
  }
  openProject(project.id);
}

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <header class="row row--between">
      <div>
        <h1 class="page-title">
          项目
        </h1>
        <div class="caption">
          一个项目 = 一个目标产物 · 数据保存在本机
        </div>
      </div>
      <button
        class="btn btn--primary"
        type="button"
        @click="showCreate = true"
      >
        <Plus :size="16" />
        新建项目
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
        placeholder="搜索目标名称 / SMILES / CAS / 分子式"
      >
    </div>

    <div class="row row--between row--wrap">
      <div class="row row--wrap">
        <button
          v-for="chip in filterChips"
          :key="chip.key"
          class="btn btn--sm"
          :class="{ 'btn--primary': filter === chip.key }"
          type="button"
          @click="filter = chip.key"
        >
          {{ chip.label }}
        </button>
      </div>
      <select
        v-model="sortBy"
        class="select"
        style="width: auto; min-height: 34px; padding: 4px 10px"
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
      <template v-if="filter === 'all' && !keyword">
        <div style="margin-bottom: 12px">
          还没有项目，先从目标产物开始
        </div>
        <button
          class="btn btn--primary"
          type="button"
          @click="showCreate = true"
        >
          <Plus :size="16" />
          新建第一个项目
        </button>
      </template>
      <template v-else>
        没有匹配的项目
      </template>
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
        <div
          class="project-card__body stack"
          style="gap: 6px; text-align: left; min-width: 0"
        >
          <div class="row row--between">
            <strong>{{ project.targetName || project.name }}</strong>
            <button
              class="btn btn--ghost btn--sm"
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
          <span class="mono muted">{{ project.targetSmiles }}</span>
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
.page-title {
  margin: 0;
  font-size: var(--rs-font-heading);
}

.project-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.project-card {
  align-items: stretch;
  cursor: pointer;
}

.project-card__preview {
  width: 112px;
  flex-shrink: 0;
}

.project-card__preview :deep(.structure-preview) {
  height: 100%;
  min-height: 88px;
}

.project-card__body {
  flex: 1;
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
