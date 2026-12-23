<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Copy, Pencil, Plus, Star, Trash2 } from '@lucide/vue';
import NewRouteSheet from '@/components/project/NewRouteSheet.vue';
import BackHeader from '@/components/BackHeader.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { useRetrosynStore } from '@/stores/retrosyn';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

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

function onRouteCreated(route: { id: string }, aiSingle: boolean): void {
  showCreate.value = false;
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: route.id },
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

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <BackHeader
      title="项目详情"
      :to="{ name: 'projects' }"
    >
      <template
        v-if="project"
        #actions
      >
        <button
          class="btn btn--sm"
          type="button"
          @click="toggleFavorite"
        >
          <Star
            :size="14"
            :fill="project.favorite ? 'currentColor' : 'none'"
          />
          {{ project.favorite ? '已收藏' : '收藏' }}
        </button>
        <button
          class="btn btn--sm btn--danger"
          type="button"
          @click="deleteProject"
        >
          <Trash2 :size="14" />
          删除
        </button>
      </template>
    </BackHeader>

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
                <h2 style="margin: 0">
                  {{ project.targetName || project.name }}
                </h2>
              </div>
              <span class="chip chip--primary">
                {{ project.status === 'active' ? '进行中' : project.status }}
              </span>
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
                <div class="mono muted">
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
        <h2 style="margin: 0; font-size: var(--rs-font-title)">
          路线列表
        </h2>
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
        还没有路线；可以新建手动路线，或进入路线后使用「AI 单步分析」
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
            style="gap: 4px; text-align: left"
          >
            <div class="row row--wrap">
              <strong>{{ item.name }}</strong>
              <span class="chip">{{ item.creationMode }}</span>
            </div>
            <span
              v-if="item.description"
              class="caption"
            >{{ item.description }}</span>
            <span class="caption">
              {{ stepCount(item.id) }} 个步骤 · {{ experimentCount(item.id) }} 条实验 · 更新于
              {{ new Date(item.updatedAt).toLocaleString() }}
            </span>
          </div>
          <span class="caption">打开 →</span>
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
  gap: 16px;
  align-items: stretch;
}

.target-card__structure {
  width: 240px;
  flex-shrink: 0;
}

.target-card__structure :deep(.structure-preview) {
  height: 100%;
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
