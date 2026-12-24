<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronRight, Copy, Pencil, Plus, Star, Trash2 } from '@lucide/vue';
import NewRouteSheet from '@/components/project/NewRouteSheet.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();
const ui = useUiStore();

const projectId = computed(() => String(route.params.projectId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const routes = computed(() => store.routes.filter(item => item.projectId === projectId.value));
const showCreate = ref(false);
const copied = ref('');

const editing = ref(false);
const editName = ref('');
const editCas = ref('');
const editSmiles = ref('');
const editError = ref('');

const statusLabels: Record<string, string> = {
  active: '进行中',
  completed: '已完成',
  archived: '已归档'
};

const modeLabels: Record<string, string> = {
  auto_step: 'AI 单步',
  manual_step: '手动/逐步',
  auto_multi: 'AI 多步',
  canvas: '画布'
};

function stepCount(routeId: string): number {
  return store.steps.filter(step => step.routeId === routeId).length;
}

function experimentCount(routeId: string): number {
  const stepIds = new Set(store.steps.filter(step => step.routeId === routeId).map(step => step.id));
  return store.experiments.filter(exp => exp.stepId && stepIds.has(exp.stepId)).length;
}

function openRoute(id: string): void {
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: id }
  });
}

function onRouteCreated(created: { id: string }, aiSingle: boolean): void {
  showCreate.value = false;
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: created.id },
    query: aiSingle ? { ai: '1' } : undefined
  });
}

async function copyText(label: string, text: string): Promise<void> {
  if (!text) return;
  await navigator.clipboard?.writeText(text);
  copied.value = label;
  setTimeout(() => {
    if (copied.value === label) copied.value = '';
  }, 1500);
}

function startEdit(): void {
  if (!project.value) return;
  editing.value = true;
  editName.value = project.value.targetName || '';
  editCas.value = project.value.targetCas || '';
  editSmiles.value = project.value.targetSmiles;
  editError.value = '';
}

async function saveEdit(): Promise<void> {
  if (!project.value) return;
  editError.value = '';
  if (!editSmiles.value.trim()) {
    editError.value = 'SMILES 不能为空';
    return;
  }
  if (
    editSmiles.value.trim() !== project.value.targetSmiles &&
    !window.confirm('修改目标 SMILES 会影响路线与结构预览，确认保存？')
  ) {
    return;
  }
  await store.updateProject(project.value.id, {
    targetName: editName.value.trim() || undefined,
    targetCas: editCas.value.trim() || undefined,
    targetSmiles: editSmiles.value.trim()
  });
  editing.value = false;
}

async function toggleFavorite(): Promise<void> {
  if (!project.value) return;
  await store.updateProject(project.value.id, { favorite: !project.value.favorite });
}

async function deleteProject(): Promise<void> {
  if (!project.value) return;
  if (!window.confirm(`确认删除项目「${project.value.targetName || project.value.name}」及其路线/步骤/实验？`)) {
    return;
  }
  await store.deleteProject(project.value.id);
  void router.push({ name: 'projects' });
}

watch(
  () => ui.newRouteTick,
  () => {
    showCreate.value = true;
  }
);

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <div
      v-if="!project"
      class="empty"
    >
      项目不存在或已删除
    </div>
    <template v-else>
      <article class="glass-card stack">
        <div class="target-card">
          <div class="target-card__structure">
            <StructurePreview :smiles="editing ? editSmiles : project.targetSmiles" />
          </div>
          <div
            class="stack"
            style="gap: 10px; flex: 1; min-width: 0"
          >
            <div class="row row--between row--wrap">
              <div>
                <div class="caption">
                  目标产物
                </div>
                <h2 class="target-card__name">
                  {{ project.targetName || project.name }}
                </h2>
              </div>
              <div class="row">
                <button
                  class="btn btn--ghost btn--sm"
                  type="button"
                  :aria-label="project.favorite ? '取消收藏' : '收藏'"
                  @click="toggleFavorite"
                >
                  <Star
                    :size="16"
                    :fill="project.favorite ? 'currentColor' : 'none'"
                  />
                </button>
                <button
                  class="btn btn--ghost btn--sm btn--danger"
                  type="button"
                  aria-label="删除项目"
                  @click="deleteProject"
                >
                  <Trash2 :size="16" />
                </button>
                <span class="chip chip--primary">
                  {{ statusLabels[project.status] || project.status }}
                </span>
              </div>
            </div>

            <template v-if="!editing">
              <div
                class="stack"
                style="gap: 6px"
              >
                <div class="row row--between">
                  <span class="caption">SMILES</span>
                  <button
                    class="btn btn--ghost btn--sm"
                    type="button"
                    @click="copyText('smiles', project.targetSmiles)"
                  >
                    <Copy :size="13" />
                    {{ copied === 'smiles' ? '已复制' : '复制 SMILES' }}
                  </button>
                </div>
                <div class="mono muted smiles-box">
                  {{ project.targetSmiles }}
                </div>
              </div>
              <div class="row row--wrap">
                <span
                  v-if="project.targetCas"
                  class="chip"
                >CAS {{ project.targetCas }}</span>
                <button
                  v-if="project.targetCas"
                  class="btn btn--ghost btn--sm"
                  type="button"
                  @click="copyText('cas', project.targetCas || '')"
                >
                  <Copy :size="13" />
                  {{ copied === 'cas' ? '已复制 CAS' : '复制 CAS' }}
                </button>
                <span
                  v-if="project.formula"
                  class="chip"
                >分子式 {{ project.formula }}</span>
                <span
                  v-if="project.molecularWeight"
                  class="chip"
                >MW {{ project.molecularWeight }}</span>
              </div>
              <div>
                <button
                  class="btn btn--sm"
                  type="button"
                  @click="startEdit"
                >
                  <Pencil :size="14" />
                  编辑目标
                </button>
              </div>
            </template>

            <form
              v-else
              class="stack"
              style="gap: 8px"
              @submit.prevent="saveEdit"
            >
              <div class="field">
                <label>目标名称</label>
                <input
                  v-model="editName"
                  class="input"
                  placeholder="目标产物名称"
                >
              </div>
              <div class="field">
                <label>SMILES</label>
                <input
                  v-model="editSmiles"
                  class="input mono"
                >
              </div>
              <div class="field">
                <label>CAS</label>
                <input
                  v-model="editCas"
                  class="input"
                  placeholder="CAS 号"
                >
              </div>
              <div
                v-if="editError"
                class="error-text"
              >
                {{ editError }}
              </div>
              <div class="row">
                <button
                  class="btn btn--primary btn--sm"
                  type="submit"
                >
                  保存
                </button>
                <button
                  class="btn btn--ghost btn--sm"
                  type="button"
                  @click="editing = false"
                >
                  取消
                </button>
              </div>
            </form>
          </div>
        </div>
      </article>

      <div class="row row--between">
        <div>
          <h2 class="section-title">
            合成路线 ({{ routes.length }})
          </h2>
        </div>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="showCreate = !showCreate"
        >
          <Plus :size="14" />
          新建路线
        </button>
      </div>

      <div
        v-if="routes.length === 0"
        class="empty"
      >
        <div>还没有合成路线</div>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="showCreate = true"
        >
          <Plus :size="14" />
          创建第一条路线
        </button>
      </div>
      <div
        v-else
        class="stack"
      >
        <button
          v-for="item in routes"
          :key="item.id"
          class="list-card"
          type="button"
          @click="openRoute(item.id)"
        >
          <div
            class="stack"
            style="gap: 6px; text-align: left; min-width: 0"
          >
            <div class="row row--wrap">
              <strong>{{ item.name }}</strong>
              <span class="chip chip--primary">{{ modeLabels[item.creationMode] || item.creationMode }}</span>
            </div>
            <span
              v-if="item.description"
              class="caption"
            >{{ item.description }}</span>
            <div class="row row--wrap">
              <span class="chip">{{ stepCount(item.id) }} 个步骤</span>
              <span class="chip">{{ experimentCount(item.id) }} 条实验</span>
              <span class="caption">更新于 {{ new Date(item.updatedAt).toLocaleString() }}</span>
            </div>
          </div>
          <ChevronRight
            :size="18"
            class="muted"
            style="flex-shrink: 0"
          />
        </button>
      </div>
    </template>

    <NewRouteSheet
      :open="showCreate"
      :project-id="projectId"
      @close="showCreate = false"
      @created="onRouteCreated"
    />
  </section>
</template>

<style scoped>
.target-card {
  display: flex;
  gap: 18px;
  align-items: stretch;
}

.target-card__structure {
  width: 240px;
  flex-shrink: 0;
}

.target-card__structure :deep(.structure-preview) {
  height: 100%;
}

.target-card__name {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 700;
}

.smiles-box {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--rs-surface-2);
  border: 1px solid var(--rs-border);
}

.section-title {
  margin: 0;
  font-size: var(--rs-font-title);
  font-weight: 600;
}

@media (max-width: 640px) {
  .target-card {
    flex-direction: column;
  }

  .target-card__structure {
    width: 100%;
  }
}
</style>
