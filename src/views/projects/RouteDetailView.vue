<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronRight, Copy, ImageDown, Link2, LoaderCircle, Plus, Sparkles } from '@lucide/vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import RouteSearchPanel from '@/components/project/RouteSearchPanel.vue';
import ShareImageSheet from '@/components/share/ShareImageSheet.vue';
import { cancelJob, createShare, getJob, submitJob, type JobRecord } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';
import { generateCompoundName } from '@/utils/chemName';
import type { ShareSpec } from '@/utils/shareImage';
import type { StructurePick } from '@/utils/structurePick';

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
const productNameTouched = ref(false);
const productSmiles = ref('');
const productPickSource = ref<'library' | 'draw' | 'photo'>('library');
const error = ref('');
const firstStep = computed(() => steps.value[0]);

/** 添加步骤：选择产物结构（从库里搜 / 画结构式 / 拍照识别） */
function onProductPicked(pick: StructurePick): void {
  error.value = '';
  productSmiles.value = pick.smiles;
  productPickSource.value = pick.source;
  if (pick.source === 'draw') {
    if (!productNameTouched.value) {
      productName.value = generateCompoundName(pick.smiles);
    }
    return;
  }
  if (pick.name) {
    productName.value = pick.name;
    productNameTouched.value = false;
  } else if (!productName.value.trim()) {
    productName.value = generateCompoundName(pick.smiles);
  }
}

function stepLabel(step: { productName?: string; productSmiles: string }): string {
  return stepShareName(step);
}
const precursorNames = computed(() =>
  (firstStep.value?.reactantsJson || []).map(item =>
    typeof item.name === 'string' && item.name
      ? item.name
      : typeof item.smiles === 'string' && item.smiles.trim()
        ? generateCompoundName(item.smiles.trim())
        : '前体'
  )
);

const aiOpen = ref(false);
const aiSmiles = ref('');
const aiPickOpen = ref(false);
const aiJob = ref<JobRecord | null>(null);
const aiBusy = ref(false);
const aiError = ref('');
let pollTimer: ReturnType<typeof setTimeout> | undefined;

const multiOpen = ref(false);
const multiNotice = ref('');

const shareBusy = ref(false);
const shareError = ref('');
const shareLink = ref('');
const shareExpiresAt = ref('');
const shareCopied = ref(false);
const linkPanelOpen = ref(false);

/* ---------- 图片分享（路线卡片） ---------- */
const imageShareOpen = ref(false);
const imageShareSpec = ref<ShareSpec | null>(null);

function stepShareName(step: { productName?: string; productSmiles: string }): string {
  const typed = (step.productName || '').trim();
  if (typed) return typed;
  return generateCompoundName(step.productSmiles) || '未命名产物';
}

function openRouteImageShare(): void {
  imageShareSpec.value = {
    kind: 'route',
    route: {
      projectName: project.value?.name,
      routeName: currentRoute.value?.name || '合成路线',
      description: currentRoute.value?.description,
      targetName: project.value?.targetName || project.value?.name,
      targetSmiles: project.value?.targetSmiles,
      targetCas: project.value?.targetCas,
      steps: steps.value.map(step => ({
        index: step.stepIndex,
        name: stepShareName(step),
        smiles: step.productSmiles,
        reactants: (step.reactantsJson || [])
          .map(item => {
            if (typeof item.name === 'string' && item.name.trim()) return item.name.trim();
            if (typeof item.smiles === 'string' && item.smiles.trim()) {
              return generateCompoundName(item.smiles.trim());
            }
            return '';
          })
          .filter(Boolean)
      }))
    }
  };
  imageShareOpen.value = true;
}

function closeRouteImageShare(): void {
  imageShareOpen.value = false;
}

function openLinkShare(): void {
  linkPanelOpen.value = !linkPanelOpen.value;
  shareError.value = '';
  shareLink.value = '';
  if (linkPanelOpen.value) void shareRoute();
}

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
    error.value = '请先选择或绘制产物结构式';
    return;
  }
  try {
    const step = await store.createStep(routeId.value, {
      productName: productName.value,
      productSmiles: productSmiles.value
    });
    productName.value = '';
    productNameTouched.value = false;
    productSmiles.value = '';
    productPickSource.value = 'library';
    showCreate.value = false;
    openStep(step.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建步骤失败';
  }
}

/** AI 单步分析：通过库 / 画板 / 拍照更换目标产物结构 */
function onAiStructurePicked(pick: StructurePick): void {
  aiError.value = '';
  aiSmiles.value = pick.smiles;
  aiPickOpen.value = false;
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

function defaultTargetSmiles(): string {
  return project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
}

function openMulti(): void {
  multiNotice.value = '';
  aiOpen.value = false;
  multiOpen.value = true;
}

function onMultiAdopted(count: number): void {
  multiNotice.value = `已采用路线，新增 ${count} 个步骤`;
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
      } else if (job.status === 'done' && job.resultExpired && !aiJob.value?.resultJson?.reactions?.length) {
        aiError.value = '本次结果已超过保留时间并被清除，请重新预测';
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
    aiError.value = '当前没有可预测的目标产物结构，请先选择或绘制结构';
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
      aiSmiles.value = defaultTargetSmiles();
    }
  },
  { immediate: true }
);

watch(
  () => route.query.multi,
  val => {
    if (val === '1') multiOpen.value = true;
  },
  { immediate: true }
);

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (imageShareOpen.value) {
    imageShareOpen.value = false;
    return;
  }
  if (linkPanelOpen.value) linkPanelOpen.value = false;
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  await store.init();
  if (aiOpen.value && !aiSmiles.value) {
    aiSmiles.value =
      project.value?.targetSmiles || steps.value[steps.value.length - 1]?.productSmiles || '';
  }
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
  stopPolling();
  imageShareOpen.value = false;
});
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
            class="btn btn--sm btn--primary"
            type="button"
            @click="openRouteImageShare"
          >
            <ImageDown :size="14" />
            分享图片
          </button>
          <button
            class="btn btn--sm"
            type="button"
            :disabled="shareBusy"
            @click="openLinkShare"
          >
            <Link2 :size="14" />
            {{ shareBusy ? '生成链接…' : '分享链接' }}
          </button>
          <button
            class="btn btn--sm"
            :class="{ 'btn--primary': multiOpen }"
            type="button"
            @click="openMulti"
          >
            <Sparkles :size="14" />
            AI 多步搜索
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
            class="btn btn--sm"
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
        v-if="linkPanelOpen"
        class="glass-card stack"
      >
        <div class="row row--between">
          <strong>路线只读链接（7 天有效）</strong>
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            @click="linkPanelOpen = false"
          >
            关闭
          </button>
        </div>
        <div
          v-if="shareBusy"
          class="caption"
        >
          正在生成分享链接…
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
          <label>待预测的目标产物结构</label>
          <div
            v-if="aiSmiles"
            class="route-ai-structure"
          >
            <div class="route-ai-structure__thumb">
              <StructurePreview
                :smiles="aiSmiles"
                crisp
              />
            </div>
            <div class="stack-sm route-ai-structure__text">
              <strong>{{ generateCompoundName(aiSmiles) || '目标产物' }}</strong>
              <span class="caption">默认取项目目标产物 / 上一步产物</span>
            </div>
          </div>
          <div
            v-else
            class="caption"
          >
            当前项目还没有目标产物结构，请先选择或绘制。
          </div>
          <div class="row row--wrap">
            <button
              class="btn btn--sm"
              type="button"
              @click="aiPickOpen = !aiPickOpen"
            >
              {{ aiPickOpen ? '收起结构选择' : '更换产物结构' }}
            </button>
          </div>
          <StructurePicker
            v-if="aiPickOpen"
            :current-smiles="aiSmiles"
            @select="onAiStructurePicked"
          />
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
          <template v-if="aiJob.resultExpired">
            本次结果已超过保留时间并被清除，请重新预测
          </template>
          <template v-else>
            没有返回候选结果
          </template>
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
            placeholder="留空则根据结构式自动命名，例如：中间体 A"
            @input="productNameTouched = true"
          >
        </div>
        <div class="field">
          <label>产物结构式（从库里搜 / 画 / 拍照）</label>
          <StructurePicker
            :current-smiles="productSmiles"
            :current-name="productName"
            :initial-source="productPickSource"
            @select="onProductPicked"
          />
          <div
            v-if="productSmiles"
            class="route-step-preview"
          >
            <StructurePreview
              :smiles="productSmiles"
              crisp
            />
            <span class="caption">已选择本步产物结构{{ productName ? `：${productName}` : '' }}</span>
          </div>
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
              {{ firstStep ? stepLabel(firstStep) : project?.targetName || '目标产物' }}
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
                {{ firstStep ? stepLabel(firstStep) : project?.targetName || '产物' }}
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
                <strong>{{ stepLabel(step) }}</strong>
                <div class="row">
                  <span class="chip chip--primary">{{ originLabels[step.origin] || step.origin }}</span>
                  <span class="chip">{{ statusLabels[step.status] || step.status }}</span>
                </div>
              </div>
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

      <div
        v-if="multiNotice"
        class="success-text"
      >
        {{ multiNotice }}
      </div>

      <RouteSearchPanel
        :open="multiOpen"
        :route-id="routeId"
        :initial-smiles="defaultTargetSmiles()"
        @close="multiOpen = false"
        @adopted="onMultiAdopted"
      />

      <ShareImageSheet
        :open="imageShareOpen"
        :spec="imageShareSpec"
        @close="closeRouteImageShare"
      />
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

.route-step-preview,
.route-ai-structure {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--chem-bg);
}

.route-step-preview {
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
}

.route-step-preview :deep(.structure-preview) {
  min-height: 120px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.route-ai-structure__thumb {
  width: 84px;
  height: 60px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--surface);
}

.route-ai-structure__thumb :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.route-ai-structure__thumb :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.route-ai-structure__text {
  gap: 2px;
  min-width: 0;
}

.spin {
  animation: spin 1s linear infinite;
}

@media (min-width: 1200px) {
  .page {
    max-width: 980px;
  }

  .tabs-bar {
    width: fit-content;
  }

  .tab-btn {
    flex: 0 0 auto;
    min-width: 96px;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
