<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronRight, Copy, LoaderCircle, Plus, Share2, Sparkles } from '@lucide/vue';
import { cancelJob, createShare, getJob, submitJob, type JobRecord } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();
const ui = useUiStore();

const projectId = computed(() => String(route.params.projectId));
const routeId = computed(() => String(route.params.routeId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const currentRoute = computed(() => store.routes.find(item => item.id === routeId.value));
const steps = computed(() =>
  store.steps.filter(item => item.routeId === routeId.value).sort((a, b) => a.stepIndex - b.stepIndex)
);

const viewMode = ref<'chain' | 'tree' | 'net'>('chain');
const showCreate = ref(false);
const productName = ref('');
const productSmiles = ref('');
const error = ref('');
const firstStep = computed(() => steps.value[0]);
const precursorNames = computed(() =>
  (firstStep.value?.reactantsJson || []).map(item =>
    typeof item.name === 'string' && item.name
      ? item.name
      : typeof item.smiles === 'string'
        ? item.smiles
        : '前体'
  )
);

const aiOpen = ref(false);
const aiSmiles = ref('');
const aiJob = ref<JobRecord | null>(null);
const aiBusy = ref(false);
const aiError = ref('');
let pollTimer: ReturnType<typeof setTimeout> | undefined;

const shareBusy = ref(false);
const shareError = ref('');
const shareLink = ref('');
const shareExpiresAt = ref('');
const shareCopied = ref(false);

const originLabels: Record<string, string> = {
  manual: '手动添加',
  ai_single: 'AI 单步预测',
  ai_multi: 'AI 多步'
};

const statusLabels: Record<string, string> = {
  pending: '待实验',
  running: '进行中',
  done: '已完成',
  failed: '失败'
};

function buildSnapshot(): Record<string, unknown> {
  return {
    formatVersion: '1',
    sharedAt: new Date().toISOString(),
    project: project.value
      ? {
          name: project.value.name,
          targetName: project.value.targetName,
          targetSmiles: project.value.targetSmiles,
          targetCas: project.value.targetCas
        }
      : null,
    route: currentRoute.value
      ? { name: currentRoute.value.name, description: currentRoute.value.description }
      : null,
    steps: steps.value.map(step => ({
      stepIndex: step.stepIndex,
      productName: step.productName,
      productSmiles: step.productSmiles,
      reactantsJson: step.reactantsJson,
      conditionsJson: step.conditionsJson,
      experiments: store.experiments
        .filter(exp => exp.stepId === step.id)
        .map(exp => ({ title: exp.title, observations: exp.observations })),
      analyses: store.analyses
        .filter(ana => ana.scope === 'step' && ana.targetId === step.id)
        .map(ana => ({ module: ana.module, title: ana.title, text: ana.text }))
    }))
  };
}

async function shareRoute(): Promise<void> {
  shareError.value = '';
  shareLink.value = '';
  shareBusy.value = true;
  try {
    const res = await createShare({ ownerType: 'route', expiresInDays: 7, content: buildSnapshot() });
    shareLink.value = `${location.origin}${import.meta.env.BASE_URL}share/${res.token}`;
    shareExpiresAt.value = res.expiresAt || '';
  } catch (err) {
    shareError.value = err instanceof Error ? err.message : '创建分享失败（需登录并连接服务器）';
  } finally {
    shareBusy.value = false;
  }
}

async function copyShareLink(): Promise<void> {
  await navigator.clipboard?.writeText(shareLink.value);
  shareCopied.value = true;
  setTimeout(() => {
    shareCopied.value = false;
  }, 1500);
}

const aiCandidates = computed(() => aiJob.value?.resultJson?.reactions || []);

function openStep(stepId: string): void {
  void router.push({
    name: 'stepDetail',
    params: { projectId: projectId.value, routeId: routeId.value, stepId }
  });
}

async function createStep(): Promise<void> {
  error.value = '';
  if (!productSmiles.value.trim()) {
    error.value = '请填写产物 SMILES';
    return;
  }
  try {
    const step = await store.createStep(routeId.value, {
      productName: productName.value,
      productSmiles: productSmiles.value
    });
    productName.value = '';
    productSmiles.value = '';
    showCreate.value = false;
    openStep(step.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建步骤失败';
  }
}

function stopPolling(): void {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = undefined;
  }
}

function openAi(): void {
  aiOpen.value = !aiOpen.value;
  aiError.value = '';
  if (aiOpen.value && !aiSmiles.value) {
    aiSmiles.value =
      project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
  }
}

async function pollJob(publicId: string): Promise<void> {
  stopPolling();
  try {
    const job = await getJob(publicId);
    aiJob.value = job;
    if (['done', 'failed', 'cancelled', 'stale'].includes(job.status)) {
      aiBusy.value = false;
      if (job.status === 'failed') {
        aiError.value = job.errorText || '预测失败';
      }
      return;
    }
    pollTimer = setTimeout(() => void pollJob(publicId), 1500);
  } catch (err) {
    aiBusy.value = false;
    aiError.value = err instanceof Error ? err.message : '查询作业失败';
  }
}

async function startPredict(): Promise<void> {
  aiError.value = '';
  aiJob.value = null;
  if (!aiSmiles.value.trim()) {
    aiError.value = '请填写目标产物 SMILES';
    return;
  }
  aiBusy.value = true;
  try {
    const job = await submitJob({ kind: 'predict', smiles: aiSmiles.value.trim(), num_results: 5 });
    aiJob.value = job;
    if (['done', 'failed', 'cancelled'].includes(job.status)) {
      aiBusy.value = false;
      if (job.status === 'failed') aiError.value = job.errorText || '预测失败';
      return;
    }
    pollTimer = setTimeout(() => void pollJob(job.publicId), 1200);
  } catch (err) {
    aiBusy.value = false;
    aiError.value = err instanceof Error ? err.message : '提交预测失败（需登录并连接服务器）';
  }
}

async function cancelPredict(): Promise<void> {
  if (!aiJob.value) return;
  try {
    await cancelJob(aiJob.value.publicId);
  } catch {
    // 忽略取消失败，停止轮询
  }
  stopPolling();
  aiBusy.value = false;
  aiJob.value = { ...aiJob.value, status: 'cancelled' };
}

async function adoptCandidate(index: number): Promise<void> {
  const candidate = aiCandidates.value[index];
  if (!candidate) return;
  const product = candidate.product || aiSmiles.value.trim();
  const reactants = Array.isArray(candidate.reactants) ? candidate.reactants : [];
  const step = await store.createStep(routeId.value, {
    productSmiles: product,
    productName: '',
    reactantsJson: reactants.map(smiles => ({ smiles }))
  });
  aiOpen.value = false;
  openStep(step.id);
}

watch(
  () => ui.newStepTick,
  () => {
    showCreate.value = true;
  }
);

watch(
  () => route.query.ai,
  val => {
    if (val === '1') {
      aiOpen.value = true;
      aiSmiles.value =
        project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
    }
  },
  { immediate: true }
);

onMounted(async () => {
  await store.init();
  if (aiOpen.value && !aiSmiles.value) {
    aiSmiles.value =
      project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
  }
});

onUnmounted(stopPolling);
</script>

<template>
  <section class="page">
    <div
      v-if="!currentRoute"
      class="empty"
    >
      路线不存在或已删除
    </div>
    <template v-else>
      <div class="stack-sm">
        <div class="t-16 fw-600">
          {{ currentRoute.name }}
        </div>
        <div class="t-12 muted">
          {{ project?.targetName || project?.name }} · {{ steps.length }} 个步骤
        </div>
      </div>
      <div class="row row--between row--wrap">
        <span class="caption">{{ steps.length }} 个步骤 · 从目标产物向原料逐步逆推</span>
        <div class="row row--wrap">
          <button
            class="btn btn--sm"
            type="button"
            :disabled="shareBusy"
            @click="shareRoute"
          >
            <Share2 :size="14" />
            {{ shareBusy ? '生成中…' : '分享路线' }}
          </button>
          <button
            class="btn btn--sm"
            :class="{ 'btn--primary': aiOpen }"
            type="button"
            @click="openAi"
          >
            <Sparkles :size="14" />
            AI 单步分析
          </button>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            @click="showCreate = !showCreate"
          >
            <Plus :size="14" />
            添加步骤
          </button>
        </div>
      </div>

      <div class="tabs-bar">
        <button
          class="tab-btn"
          :class="{ 'is-active': viewMode === 'chain' }"
          type="button"
          @click="viewMode = 'chain'"
        >
          步骤链
        </button>
        <button
          class="tab-btn"
          :class="{ 'is-active': viewMode === 'tree' }"
          type="button"
          @click="viewMode = 'tree'"
        >
          树视图
        </button>
        <button
          class="tab-btn"
          :class="{ 'is-active': viewMode === 'net' }"
          type="button"
          @click="viewMode = 'net'"
        >
          网络视图
        </button>
      </div>

      <div
        v-if="shareError || shareLink"
        class="glass-card stack"
      >
        <div class="row row--between">
          <strong>路线分享（7 天有效）</strong>
          <button
            v-if="shareLink"
            class="btn btn--ghost btn--sm"
            type="button"
            @click="shareLink = ''"
          >
            关闭
          </button>
        </div>
        <div
          v-if="shareError"
          class="error-text"
        >
          {{ shareError }}
        </div>
        <template v-if="shareLink">
          <div class="row">
            <input
              class="input mono"
              readonly
              :value="shareLink"
            >
            <button
              class="btn btn--primary btn--sm"
              type="button"
              @click="copyShareLink"
            >
              <Copy :size="14" />
              {{ shareCopied ? '已复制' : '复制' }}
            </button>
          </div>
          <div class="caption">
            只读快照包含当前路线步骤、条件与 AI 分析；到期或撤销后失效。
          </div>
        </template>
      </div>

      <div
        v-if="aiOpen"
        class="glass-card stack"
      >
        <div class="row row--between">
          <strong>单步逆合成预测</strong>
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            @click="aiOpen = false"
          >
            关闭
          </button>
        </div>
        <div class="field">
          <label>目标产物 SMILES</label>
          <input
            v-model="aiSmiles"
            class="input mono"
            placeholder="CC(=O)Oc1ccccc1C(=O)O"
          >
        </div>
        <div class="row row--wrap">
          <button
            class="btn btn--primary"
            type="button"
            :disabled="aiBusy"
            @click="startPredict"
          >
            <LoaderCircle
              v-if="aiBusy"
              :size="14"
              class="spin"
            />
            <Sparkles
              v-else
              :size="14"
            />
            {{ aiBusy ? '预测中…' : '开始预测' }}
          </button>
          <button
            v-if="aiBusy"
            class="btn"
            type="button"
            @click="cancelPredict"
          >
            取消
          </button>
          <span
            v-if="aiJob"
            class="caption"
          >
            状态：{{ aiJob.status }} · {{ aiJob.progressJson?.phase || '' }}
          </span>
        </div>
        <div
          v-if="aiError"
          class="error-text"
        >
          {{ aiError }}
        </div>
        <div
          v-if="aiJob?.status === 'failed' && aiJob.errorText"
          class="error-text"
        >
          {{ aiJob.errorText }}
        </div>
        <div
          v-if="aiCandidates.length > 0"
          class="stack"
          style="gap: 8px"
        >
          <div class="caption">
            候选前体（按概率排序）
          </div>
          <div
            v-for="(item, index) in aiCandidates"
            :key="index"
            class="candidate stack"
          >
            <div class="row row--between row--wrap">
              <strong>候选 {{ index + 1 }}</strong>
              <span class="chip chip--primary">{{ Math.round((item.probability || 0) * 100) }}%</span>
            </div>
            <div class="mono">
              前体：{{ (item.reactants || []).join(' + ') || item.reaction }}
            </div>
            <div class="mono muted">
              产物：{{ item.product || aiSmiles }}
            </div>
            <div class="row">
              <button
                class="btn btn--primary btn--sm"
                type="button"
                @click="adoptCandidate(index)"
              >
                采用并创建步骤
              </button>
            </div>
          </div>
        </div>
        <div
          v-else-if="aiJob?.status === 'done'"
          class="empty"
        >
          没有返回候选结果
        </div>
      </div>

      <form
        v-if="showCreate"
        class="glass-card stack"
        @submit.prevent="createStep"
      >
        <div class="field">
          <label>本步产物名称</label>
          <input
            v-model="productName"
            class="input"
            placeholder="例如：中间体 A"
          >
        </div>
        <div class="field">
          <label>产物 SMILES *</label>
          <input
            v-model="productSmiles"
            class="input mono"
            placeholder="CC(=O)Oc1ccccc1C(=O)O"
          >
        </div>
        <div
          v-if="error"
          class="error-text"
        >
          {{ error }}
        </div>
        <div class="row">
          <button
            class="btn btn--primary"
            type="submit"
          >
            保存步骤
          </button>
          <button
            class="btn btn--ghost"
            type="button"
            @click="showCreate = false"
          >
            取消
          </button>
        </div>
      </form>

      <div
        v-if="steps.length === 0"
        class="empty"
      >
        该路线还没有步骤，点击「添加步骤」或「AI 单步分析」开始
      </div>
      <template v-else-if="viewMode === 'tree'">
        <div class="card stack-sm">
          <div class="t-14 fw-600">
            树视图（目标产物 → 关键前体）
          </div>
          <div
            class="chem-box stack-sm"
            style="min-height: 180px; padding: 16px; text-align: center"
          >
            <span class="chip chip--primary">
              {{ firstStep?.productName || project?.targetName || '目标产物' }}
            </span>
            <span class="t-12 muted">
              {{ firstStep?.conditionsJson?.solvent || '条件未填写' }}
              <template v-if="firstStep?.conditionsJson?.temperature">
                · {{ firstStep.conditionsJson.temperature }}
              </template>
            </span>
            <div
              class="row row--wrap"
              style="justify-content: center"
            >
              <span
                v-for="(name, index) in precursorNames"
                :key="index"
                class="chip"
              >{{ name }}</span>
              <span
                v-if="precursorNames.length === 0"
                class="t-12 muted"
              >暂未填写前体</span>
            </div>
          </div>
        </div>
      </template>
      <template v-else-if="viewMode === 'net'">
        <div class="card stack-sm">
          <div class="t-14 fw-600">
            网络视图
          </div>
          <div
            class="chem-box"
            style="min-height: 190px; padding: 16px"
          >
            <div class="route-net">
              <div
                class="stack-sm"
                style="align-items: flex-end"
              >
                <span
                  v-for="(name, index) in precursorNames"
                  :key="index"
                  class="route-net__node"
                >{{ name }}</span>
                <span
                  v-if="precursorNames.length === 0"
                  class="route-net__node"
                >前体</span>
              </div>
              <span class="route-net__arrow">→</span>
              <span class="route-net__node route-net__node--accent">步骤 1</span>
              <span class="route-net__arrow">→</span>
              <span class="route-net__node route-net__node--target">
                {{ firstStep?.productName || project?.targetName || '产物' }}
              </span>
            </div>
          </div>
        </div>
      </template>
      <div
        v-else
        class="timeline"
      >
        <div
          v-for="(step, index) in steps"
          :key="step.id"
          class="timeline__item"
        >
          <div class="timeline__rail">
            <span class="timeline__dot">{{ step.stepIndex }}</span>
            <span
              v-if="index < steps.length - 1"
              class="timeline__line"
            />
          </div>
          <button
            class="list-card timeline__card"
            type="button"
            @click="openStep(step.id)"
          >
            <div
              class="stack"
              style="gap: 6px; text-align: left; min-width: 0; flex: 1"
            >
              <div class="row row--between row--wrap">
                <strong>{{ step.productName || '未命名产物' }}</strong>
                <div class="row">
                  <span class="chip chip--primary">{{ originLabels[step.origin] || step.origin }}</span>
                  <span class="chip">{{ statusLabels[step.status] || step.status }}</span>
                </div>
              </div>
              <span class="mono muted">{{ step.productSmiles }}</span>
              <span
                v-if="step.reactantsJson?.length"
                class="caption"
              >
                前体数：{{ step.reactantsJson.length }} 个
              </span>
            </div>
            <ChevronRight
              :size="18"
              class="muted"
              style="flex-shrink: 0"
            />
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.candidate {
  gap: 6px;
  padding: 12px;
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
  border: 1px solid var(--rs-border);
}

.timeline {
  display: flex;
  flex-direction: column;
}

.timeline__item {
  display: flex;
  gap: 12px;
  align-items: stretch;
}

.timeline__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 28px;
  flex-shrink: 0;
  padding-top: 16px;
}

.timeline__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: var(--rs-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.timeline__line {
  flex: 1;
  width: 2px;
  margin-top: 6px;
  margin-bottom: -16px;
  background: var(--rs-border-strong);
  border-radius: 2px;
}

.timeline__card {
  margin-bottom: 12px;
}

.route-net {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
  width: 100%;
}

.route-net__node {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: var(--surface);
  font-size: 12px;
  text-align: center;
}

.route-net__node--accent {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.route-net__node--target {
  border-color: var(--accent);
  font-weight: 600;
}

.route-net__arrow {
  color: var(--text-muted);
  font-size: 18px;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
