<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowDown, Copy, LoaderCircle, Plus, Share2, Sparkles } from '@lucide/vue';
import BackHeader from '@/components/BackHeader.vue';
import { cancelJob, createShare, getJob, submitJob, type JobRecord } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const projectId = computed(() => String(route.params.projectId));
const routeId = computed(() => String(route.params.routeId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const currentRoute = computed(() => store.routes.find(item => item.id === routeId.value));
const steps = computed(() =>
  store.steps.filter(item => item.routeId === routeId.value).sort((a, b) => a.stepIndex - b.stepIndex)
);

const showCreate = ref(false);
const productName = ref('');
const productSmiles = ref('');
const error = ref('');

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

function copyShareLink(): void {
  void navigator.clipboard?.writeText(shareLink.value);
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

onMounted(async () => {
  await store.init();
  if (route.query.ai === '1') {
    aiOpen.value = true;
    aiSmiles.value =
      project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
  }
});

onUnmounted(stopPolling);
</script>

<template>
  <section class="page">
    <BackHeader
      :title="currentRoute?.name || '路线'"
      :subtitle="project?.targetName || project?.name"
      :to="{ name: 'projectDetail', params: { projectId } }"
    />
    <div
      v-if="!currentRoute"
      class="empty"
    >
      路线不存在或已删除
    </div>
    <template v-else>
      <div class="row row--between row--wrap">
        <span class="caption">{{ steps.length }} 个步骤 · 从目标产物向原料逐步逆推</span>
        <div class="row">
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
              复制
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
      <div
        v-else
        class="page"
      >
        <template
          v-for="(step, index) in steps"
          :key="step.id"
        >
          <button
            class="list-card"
            type="button"
            @click="openStep(step.id)"
          >
            <div
              class="stack"
              style="gap: 4px; text-align: left; min-width: 0"
            >
              <div class="row">
                <span class="chip chip--primary">步骤 {{ step.stepIndex }}</span>
                <strong>{{ step.productName || '未命名产物' }}</strong>
              </div>
              <span class="mono muted">{{ step.productSmiles }}</span>
              <span class="caption">
                {{ step.origin === 'manual' ? '手动创建' : step.origin }} · {{ step.status }}
              </span>
            </div>
            <span class="caption">打开 →</span>
          </button>
          <div
            v-if="index < steps.length - 1"
            class="row"
            style="justify-content: center"
            aria-hidden="true"
          >
            <ArrowDown
              :size="18"
              class="muted"
            />
          </div>
        </template>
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
