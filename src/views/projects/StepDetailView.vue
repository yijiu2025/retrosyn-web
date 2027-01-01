<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { LoaderCircle, Send, Sparkles } from '@lucide/vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import StoichTable from '@/components/StoichTable.vue';
import { analyzeStepContext, followupContext } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';
import { localMolecularInfo } from '@/utils/chemName';
import type { StepConditions } from '@/local/types';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const projectId = computed(() => String(route.params.projectId));
const routeId = computed(() => String(route.params.routeId));
const stepId = computed(() => String(route.params.stepId));
const step = computed(() => store.steps.find(item => item.id === stepId.value));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const routeRecord = computed(() => store.routes.find(item => item.id === routeId.value));
const experiments = computed(() =>
  store.experiments
    .filter(item => item.stepId === stepId.value)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
);

type StepTab = 'conditions' | 'experiments' | 'analysis' | 'notes' | 'feasibility';
const initialTab = String(route.query.tab || '') as StepTab;
const tab = ref<StepTab>(
  ['conditions', 'experiments', 'analysis', 'notes', 'feasibility'].includes(initialTab)
    ? initialTab
    : 'conditions'
);
const stepMeta = computed(() => {
  const info = localMolecularInfo(step.value?.productSmiles || '');
  const formula = info?.formula || '—';
  const mw = info?.molecularWeight !== undefined ? info.molecularWeight : '—';
  return `分子式 ${formula} · 分子量 ${mw}`;
});

const feasibility = computed(() =>
  store.analyses.find(
    item => item.scope === 'step' && item.targetId === stepId.value && item.module === 'forward_feasibility'
  )
);

function openExperiment(experimentId: string): void {
  void router.push({ name: 'experimentDetail', params: { experimentId } });
}

const conditions = ref<StepConditions>({ baseMmol: 1, stoich: [] });
const conditionMessage = ref('');
const conditionError = ref('');

watch(
  () => step.value?.id,
  () => {
    const source = step.value?.conditionsJson;
    conditions.value = source
      ? JSON.parse(JSON.stringify(source))
      : { baseMmol: 1, stoich: [] };
    conditionMessage.value = '';
    conditionError.value = '';
  },
  { immediate: true }
);

const stoichRows = computed({
  get: () => conditions.value.stoich || [],
  set: value => {
    conditions.value = { ...conditions.value, stoich: value };
  }
});
const baseMmol = computed({
  get: () => Number(conditions.value.baseMmol) || 1,
  set: value => {
    conditions.value = { ...conditions.value, baseMmol: value };
  }
});

async function saveConditions(): Promise<void> {
  conditionMessage.value = '';
  conditionError.value = '';
  try {
    await store.saveConditions(stepId.value, { ...conditions.value });
    conditionMessage.value = '已保存到本地';
  } catch (err) {
    conditionError.value = err instanceof Error ? err.message : '保存失败';
  }
}

const showExpForm = ref(false);
const expForm = ref({ title: '', objective: '', procedureMd: '', observations: '' });
const expError = ref('');

async function addExperiment(): Promise<void> {
  expError.value = '';
  if (!expForm.value.title.trim() && !expForm.value.procedureMd.trim()) {
    expError.value = '请填写实验标题或操作步骤';
    return;
  }
  try {
    await store.addExperiment(stepId.value, { ...expForm.value });
    expForm.value = { title: '', objective: '', procedureMd: '', observations: '' };
    showExpForm.value = false;
  } catch (err) {
    expError.value = err instanceof Error ? err.message : '保存失败';
  }
}

const notesDraft = ref('');
watch(
  () => step.value?.notes,
  value => {
    notesDraft.value = value || '';
  },
  { immediate: true }
);
const notesMessage = ref('');
async function saveNotes(): Promise<void> {
  await store.updateStep(stepId.value, { notes: notesDraft.value });
  notesMessage.value = '已保存到本地';
  setTimeout(() => (notesMessage.value = ''), 2000);
}

const moduleGroups = [
  { title: '总述', modules: [{ key: 'summary', label: '总述与反应类型' }] },
  { title: '反应机理', modules: [{ key: 'mechanism', label: '反应机理' }] },
  {
    title: '条件与投料',
    modules: [
      { key: 'conditions', label: '反应条件' },
      { key: 'order', label: '投料顺序' },
      { key: 'workup', label: '后处理' }
    ]
  },
  {
    title: '结果与表征',
    modules: [
      { key: 'outcome', label: '预期结果' },
      { key: 'byproducts', label: '副产物' },
      { key: 'lcms', label: 'LCMS 解读' },
      { key: 'nmr', label: 'NMR 归属' }
    ]
  },
  { title: '纯化', modules: [{ key: 'tlc', label: '点板/过柱 TLC' }] },
  {
    title: '安全',
    modules: [
      { key: 'safety', label: '过程安全' },
      { key: 'toxicity', label: '毒性与防护' }
    ]
  }
];

const moduleTitles: Record<string, string> = {};
for (const group of moduleGroups) {
  for (const item of group.modules) moduleTitles[item.key] = item.label;
}

const analysisMap = computed(() => {
  const map = new Map<string, { text: string; model?: string; source?: string; updatedAt: string }>();
  for (const item of store.analyses) {
    if (item.scope === 'step' && item.targetId === stepId.value) map.set(item.module, item);
  }
  return map;
});
const analyzing = ref<Record<string, boolean>>({});
const analysisErrors = ref<Record<string, string>>({});
const followupModule = ref('');
const followupQuestion = ref('');
const followupLoading = ref(false);
const followupAnswers = ref<Record<string, string>>({});

function buildContext(): Record<string, unknown> {
  return {
    scope: 'step',
    project: project.value
      ? {
          name: project.value.name,
          targetName: project.value.targetName,
          targetSmiles: project.value.targetSmiles,
          targetCas: project.value.targetCas
        }
      : null,
    route: routeRecord.value
      ? { name: routeRecord.value.name, description: routeRecord.value.description }
      : null,
    step: step.value
      ? {
          stepIndex: step.value.stepIndex,
          productName: step.value.productName,
          productSmiles: step.value.productSmiles,
          reactantsJson: step.value.reactantsJson,
          conditionsJson: conditions.value,
          notes: step.value.notes
        }
      : null,
    experiments: experiments.value.map(item => ({
      title: item.title,
      objective: item.objective,
      procedureMd: item.procedureMd,
      observations: item.observations
    }))
  };
}

async function runAnalysis(module: string): Promise<void> {
  if (analyzing.value[module]) return;
  analyzing.value = { ...analyzing.value, [module]: true };
  analysisErrors.value = { ...analysisErrors.value, [module]: '' };
  try {
    const result = await analyzeStepContext({ module, context: buildContext() });
    await store.saveAnalysis({
      scope: 'step',
      targetId: stepId.value,
      module,
      title: result.title || moduleTitles[module],
      text: result.text,
      model: result.model,
      source: result.source
    });
  } catch (err) {
    analysisErrors.value = {
      ...analysisErrors.value,
      [module]: err instanceof Error ? err.message : '分析失败（需登录并连接服务器）'
    };
  } finally {
    analyzing.value = { ...analyzing.value, [module]: false };
  }
}

function openFollowup(module: string): void {
  followupModule.value = followupModule.value === module ? '' : module;
  followupQuestion.value = '';
}

async function askFollowup(module: string): Promise<void> {
  if (!followupQuestion.value.trim() || followupLoading.value) return;
  followupLoading.value = true;
  try {
    const previous = analysisMap.value.get(module)?.text || '';
    const result = await followupContext({
      module,
      question: followupQuestion.value,
      context: buildContext(),
      previousText: previous
    });
    followupAnswers.value = { ...followupAnswers.value, [module]: result.text };
    followupQuestion.value = '';
  } catch (err) {
    analysisErrors.value = {
      ...analysisErrors.value,
      [module]: err instanceof Error ? err.message : '追问失败'
    };
  } finally {
    followupLoading.value = false;
  }
}

void store.init();
</script>

<template>
  <section class="page">
    <div
      v-if="!step"
      class="empty"
    >
      步骤不存在或已删除
    </div>
    <template v-else>
      <article class="glass-card step-hero">
        <div class="step-hero__preview">
          <StructurePreview
            :smiles="step.productSmiles"
            compact
          />
        </div>
        <div
          class="stack"
          style="gap: 8px; flex: 1; min-width: 0"
        >
          <div class="row row--between row--wrap">
            <strong style="font-size: 16px">{{ step.productName || '未命名产物' }}</strong>
            <div class="row">
              <span class="chip chip--primary">步骤 {{ step.stepIndex }}</span>
              <span class="chip">{{ step.status }}</span>
            </div>
          </div>
          <div class="caption">
            {{ stepMeta }}
          </div>
        </div>
      </article>

      <div class="tabs">
        <button
          class="tabs__item"
          :class="{ 'is-active': tab === 'conditions' }"
          type="button"
          @click="tab = 'conditions'"
        >
          条件与投料
        </button>
        <button
          class="tabs__item"
          :class="{ 'is-active': tab === 'experiments' }"
          type="button"
          @click="tab = 'experiments'"
        >
          实验记录
        </button>
        <button
          class="tabs__item"
          :class="{ 'is-active': tab === 'analysis' }"
          type="button"
          @click="tab = 'analysis'"
        >
          AI 分析
        </button>
        <button
          class="tabs__item"
          :class="{ 'is-active': tab === 'notes' }"
          type="button"
          @click="tab = 'notes'"
        >
          笔记
        </button>
        <button
          class="tabs__item"
          :class="{ 'is-active': tab === 'feasibility' }"
          type="button"
          @click="tab = 'feasibility'"
        >
          可行性
        </button>
      </div>

      <article
        v-if="tab === 'conditions'"
        class="glass-card stack"
      >
        <div class="row row--wrap">
          <div
            class="field"
            style="flex: 1; min-width: 140px"
          >
            <label>溶剂</label>
            <input
              v-model="conditions.solvent"
              class="input"
              placeholder="例如：THF"
            >
          </div>
          <div
            class="field"
            style="flex: 1; min-width: 120px"
          >
            <label>温度</label>
            <input
              v-model="conditions.temperature"
              class="input"
              placeholder="0 °C → rt"
            >
          </div>
          <div
            class="field"
            style="flex: 1; min-width: 110px"
          >
            <label>时间</label>
            <input
              v-model="conditions.time"
              class="input"
              placeholder="2 h"
            >
          </div>
          <div
            class="field"
            style="flex: 1; min-width: 110px"
          >
            <label>气氛</label>
            <input
              v-model="conditions.atmosphere"
              class="input"
              placeholder="N2"
            >
          </div>
        </div>
        <div class="divider" />
        <StoichTable
          v-model="stoichRows"
          v-model:base-mmol="baseMmol"
          :step-id="stepId"
          :before-open="() => store.saveConditions(stepId, { ...conditions }).then(() => undefined)"
        />
        <div class="field">
          <label>条件备注</label>
          <textarea
            v-model="conditions.notes"
            class="textarea"
            rows="2"
            placeholder="加料顺序、淬灭、异常现象等"
          />
        </div>
        <div class="row">
          <button
            class="btn btn--primary"
            type="button"
            @click="saveConditions"
          >
            保存条件与投料
          </button>
          <span
            v-if="conditionMessage"
            class="success-text"
          >{{ conditionMessage }}</span>
          <span
            v-if="conditionError"
            class="error-text"
          >{{ conditionError }}</span>
        </div>
      </article>

      <template v-else-if="tab === 'experiments'">
        <div class="row row--between">
          <span class="caption">共 {{ experiments.length }} 条实验记录</span>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            @click="showExpForm = !showExpForm"
          >
            + 新建实验记录
          </button>
        </div>
        <form
          v-if="showExpForm"
          class="glass-card stack"
          @submit.prevent="addExperiment"
        >
          <div class="field">
            <label>实验标题</label>
            <input
              v-model="expForm.title"
              class="input"
              placeholder="例如：第一次投料尝试"
            >
          </div>
          <div class="field">
            <label>目标</label>
            <input
              v-model="expForm.objective"
              class="input"
              placeholder="验证条件/收率"
            >
          </div>
          <div class="field">
            <label>操作步骤</label>
            <textarea
              v-model="expForm.procedureMd"
              class="textarea"
              rows="4"
              placeholder="按时间顺序记录操作"
            />
          </div>
          <div class="field">
            <label>现象与观察</label>
            <textarea
              v-model="expForm.observations"
              class="textarea"
              rows="3"
              placeholder="颜色、放气、沉淀等"
            />
          </div>
          <div
            v-if="expError"
            class="error-text"
          >
            {{ expError }}
          </div>
          <div class="row">
            <button
              class="btn btn--primary"
              type="submit"
            >
              保存实验
            </button>
            <button
              class="btn btn--ghost"
              type="button"
              @click="showExpForm = false"
            >
              取消
            </button>
          </div>
        </form>
        <div
          v-if="experiments.length === 0"
          class="empty"
        >
          还没有实验记录
        </div>
        <article
          v-for="exp in experiments"
          :key="exp.id"
          class="glass-card stack clickable-card"
          style="gap: 6px"
          role="button"
          tabindex="0"
          @click="openExperiment(exp.id)"
          @keyup.enter="openExperiment(exp.id)"
        >
          <div class="row row--between">
            <strong>{{ exp.title }}</strong>
            <span class="chip">{{ exp.status }}</span>
          </div>
          <div
            v-if="exp.objective"
            class="caption"
          >
            目标：{{ exp.objective }}
          </div>
          <p
            v-if="exp.procedureMd"
            class="pre"
          >
            {{ exp.procedureMd }}
          </p>
          <p
            v-if="exp.observations"
            class="pre muted"
          >
            观察：{{ exp.observations }}
          </p>
          <div class="caption">
            {{ new Date(exp.createdAt).toLocaleString() }}
          </div>
        </article>
      </template>

      <template v-else-if="tab === 'analysis'">
        <div class="caption">
          每个模块独立触发，结果保存在本机；也可追问。
        </div>
        <div
          v-for="group in moduleGroups"
          :key="group.title"
          class="glass-card stack"
        >
          <h2 class="group-title">
            {{ group.title }}
          </h2>
          <div class="row row--wrap">
            <button
              v-for="item in group.modules"
              :key="item.key"
              class="btn btn--sm"
              :class="analysisMap.has(item.key) ? 'btn--primary' : ''"
              type="button"
              :disabled="analyzing[item.key]"
              @click="runAnalysis(item.key)"
            >
              <LoaderCircle
                v-if="analyzing[item.key]"
                :size="14"
                class="spin"
              />
              <Sparkles
                v-else
                :size="14"
              />
              {{ analysisMap.has(item.key) ? '重新分析' : `分析${item.label}` }}
            </button>
          </div>
          <template
            v-for="item in group.modules"
            :key="`err-${item.key}`"
          >
            <div
              v-if="analysisErrors[item.key]"
              class="error-text"
            >
              {{ item.label }}：{{ analysisErrors[item.key] }}
            </div>
          </template>
          <template
            v-for="item in group.modules"
            :key="`res-${item.key}`"
          >
            <div
              v-if="analysisMap.get(item.key)"
              class="analysis-result stack"
            >
              <div class="row row--between">
                <strong>{{ item.label }}</strong>
                <span class="caption">
                  {{ analysisMap.get(item.key)?.model || 'LLM' }} ·
                  {{ analysisMap.get(item.key)?.source === 'official' ? '官方共享' : '个人配置' }}
                </span>
              </div>
              <pre class="pre">{{ analysisMap.get(item.key)?.text }}</pre>
              <div class="row row--wrap">
                <button
                  class="btn btn--sm btn--ghost"
                  type="button"
                  @click="openFollowup(item.key)"
                >
                  {{ followupModule === item.key ? '收起追问' : '追问' }}
                </button>
              </div>
              <div
                v-if="followupModule === item.key"
                class="stack"
                style="gap: 6px"
              >
                <div class="row">
                  <input
                    v-model="followupQuestion"
                    class="input"
                    placeholder="继续追问这个模块…"
                    @keyup.enter="askFollowup(item.key)"
                  >
                  <button
                    class="btn btn--primary btn--sm"
                    type="button"
                    :disabled="followupLoading"
                    @click="askFollowup(item.key)"
                  >
                    <Send :size="14" />
                    发送
                  </button>
                </div>
                <pre
                  v-if="followupAnswers[item.key]"
                  class="pre muted"
                >{{ followupAnswers[item.key] }}</pre>
              </div>
            </div>
          </template>
        </div>
      </template>

      <template v-else-if="tab === 'feasibility'">
        <article class="glass-card stack">
          <div class="row row--between">
            <strong class="t-14 fw-600">正向可行性评分</strong>
            <span class="chip">{{ feasibility ? '已分析' : '未分析' }}</span>
          </div>
          <template v-if="feasibility">
            <pre class="pre">{{ feasibility.text }}</pre>
          </template>
          <template v-else>
            <div class="empty-state">
              尚未进行正向可行性分析
            </div>
          </template>
        </article>
      </template>

      <article
        v-else
        class="glass-card stack"
      >
        <div class="field">
          <label>步骤笔记</label>
          <textarea
            v-model="notesDraft"
            class="textarea"
            rows="8"
            placeholder="记录这一步的关键经验、坑与改进方向"
          />
        </div>
        <div class="row">
          <button
            class="btn btn--primary"
            type="button"
            @click="saveNotes"
          >
            保存笔记
          </button>
          <span
            v-if="notesMessage"
            class="success-text"
          >{{ notesMessage }}</span>
        </div>
      </article>
    </template>
  </section>
</template>

<style scoped>
.step-hero {
  display: flex;
  gap: 14px;
  align-items: center;
}

.step-hero__preview {
  width: 112px;
  flex-shrink: 0;
}

@media (max-width: 480px) {
  .step-hero {
    flex-direction: column;
    align-items: stretch;
  }

  .step-hero__preview {
    width: 100%;
  }
}

.group-title {
  margin: 0;
  font-size: var(--rs-font-title);
}

.clickable-card {
  cursor: pointer;
}

.clickable-card:active {
  transform: scale(0.99);
}

.analysis-result {
  gap: 8px;
  padding: 12px;
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
}

.pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: var(--rs-font-body);
}

.spin {
  animation: spin 1s linear infinite;
}

@media (min-width: 1200px) {
  .page {
    max-width: 1120px;
  }

  .tabs {
    width: fit-content;
  }

  .tabs__item {
    flex: 0 0 auto;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
