<script setup lang="ts">
/**
 * AI 多步逆合成搜索面板
 * 统一走 preset 档位（fast / balanced / broad / verified / mcts / pdvn）+ 细粒度高级参数，
 * 所有档位共用同一常驻 worker 与已加载模型；结果默认只直返前端，勾选后才保存。
 */
import { onUnmounted, ref, watch } from 'vue';
import { ChevronDown, LoaderCircle, Sparkles, X } from '@lucide/vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import {
  cancelJob,
  getJob,
  listInferModels,
  submitJob,
  type InferModelItem,
  type JobRecord,
  type RouteCandidate
} from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';
import { generateCompoundName } from '@/utils/chemName';
import type { StructurePick } from '@/utils/structurePick';

const props = defineProps<{
  open: boolean;
  routeId: string;
  initialSmiles: string;
}>();

const emit = defineEmits<{
  close: [];
  adopted: [count: number];
}>();

const store = useRetrosynStore();

type PresetKey = 'fast' | 'balanced' | 'broad' | 'verified' | 'mcts' | 'pdvn';
type AlgorithmKey = 'retro_star' | 'bfs' | 'mcts' | 'pdvn';
interface PresetDefault {
  label: string;
  desc: string;
  algorithm: AlgorithmKey;
  valueFn: 'constant' | 'complexity';
  useForwardFilter: boolean;
  preventRepeatMolInTrees: boolean;
  andNodeCostFnClass: 'ReactionModelLogProbCost' | 'ConstantNodeEvaluator';
}

const PRESET_DEFAULTS: Record<PresetKey, PresetDefault> = {
  fast: {
    label: '快速',
    desc: '上游 CLI 等价，秒级出路线',
    algorithm: 'retro_star',
    valueFn: 'constant',
    useForwardFilter: false,
    preventRepeatMolInTrees: true,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  },
  balanced: {
    label: '均衡',
    desc: '复杂度启发式，预算内更易走通',
    algorithm: 'retro_star',
    valueFn: 'complexity',
    useForwardFilter: false,
    preventRepeatMolInTrees: false,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  },
  broad: {
    label: '广搜',
    desc: 'BFS 逐层覆盖，消耗更多预算',
    algorithm: 'bfs',
    valueFn: 'complexity',
    useForwardFilter: false,
    preventRepeatMolInTrees: false,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  },
  verified: {
    label: '正向校验',
    desc: '独立正向模型过滤候选反应',
    algorithm: 'retro_star',
    valueFn: 'constant',
    useForwardFilter: true,
    preventRepeatMolInTrees: true,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  },
  mcts: {
    label: '蒙特卡洛树',
    desc: 'P-UCB 探索，MolSetGraph 分子集合',
    algorithm: 'mcts',
    valueFn: 'constant',
    useForwardFilter: false,
    preventRepeatMolInTrees: true,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  },
  pdvn: {
    label: '双价值树',
    desc: '可合成性 + 成本双价值，PDVN-MCTS',
    algorithm: 'pdvn',
    valueFn: 'constant',
    useForwardFilter: false,
    preventRepeatMolInTrees: true,
    andNodeCostFnClass: 'ReactionModelLogProbCost'
  }
};

const MCTS_DEFAULTS = {
  mctsBoundConstant: 1.0,
  mctsBoundFunction: 'pucb_bound',
  mctsValueConstant: 0.5,
  mctsMinNumVisitToExpand: 1
};
const PDVN_DEFAULTS = {
  pdvnCDead: 5.0,
  pdvnBoundConstant: 100.0,
  pdvnValueSynConstant: 0.5,
  pdvnAndCostConstant: 0.1
};

const smiles = ref('');
const pickOpen = ref(false);
const preset = ref<PresetKey>('fast');
const model = ref('');
const models = ref<InferModelItem[]>([]);
const defaultModel = ref('');
const availableModels = ref<string[]>([]);

const maxRoutes = ref(5);
const maxCalls = ref(60);
const timeLimit = ref(120);
const maxDepth = ref(3);
const maxHeavyAtoms = ref(10);
const algorithm = ref<AlgorithmKey>('retro_star');
const valueFn = ref<'constant' | 'complexity'>('constant');
const useForwardFilter = ref(false);
const preventRepeatMolInTrees = ref(true);
const andNodeCostFnClass = ref<'ReactionModelLogProbCost' | 'ConstantNodeEvaluator'>('ReactionModelLogProbCost');
const stopOnFirstSolution = ref(false);
const expandPurchasableTarget = ref(false);
const removeStereoFromTargets = ref(false);
const limitIterations = ref(1_000_000);
const limitGraphNodes = ref(100_000_000);
const mctsBoundConstant = ref(MCTS_DEFAULTS.mctsBoundConstant);
const mctsBoundFunction = ref(MCTS_DEFAULTS.mctsBoundFunction);
const mctsValueConstant = ref(MCTS_DEFAULTS.mctsValueConstant);
const mctsMinNumVisitToExpand = ref(MCTS_DEFAULTS.mctsMinNumVisitToExpand);
const pdvnCDead = ref(PDVN_DEFAULTS.pdvnCDead);
const pdvnBoundConstant = ref(PDVN_DEFAULTS.pdvnBoundConstant);
const pdvnValueSynConstant = ref(PDVN_DEFAULTS.pdvnValueSynConstant);
const pdvnAndCostConstant = ref(PDVN_DEFAULTS.pdvnAndCostConstant);
const saveResult = ref(false);
const advancedOpen = ref(false);

const busy = ref(false);
const error = ref('');
const job = ref<JobRecord | null>(null);
const adopting = ref(false);
let pollTimer: ReturnType<typeof setTimeout> | undefined;

const routes = ref<RouteCandidate[]>([]);
const startingMaterials = ref<string[]>([]);

function stopPolling(): void {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = undefined;
  }
}

function resetResult(): void {
  job.value = null;
  routes.value = [];
  startingMaterials.value = [];
  error.value = '';
}

async function loadModels(): Promise<void> {
  try {
    const data = await listInferModels();
    models.value = data.models || [];
    defaultModel.value = data.default_model || '';
    availableModels.value = data.available || [];
  } catch {
    // 模型目录只读增强，失败不阻塞搜索提交
  }
}

watch(
  () => props.open,
  async open => {
    if (!open) {
      stopPolling();
      return;
    }
    smiles.value = props.initialSmiles || '';
    resetResult();
    await loadModels();
  },
  { immediate: true }
);

function onStructurePicked(pick: StructurePick): void {
  smiles.value = pick.smiles;
  pickOpen.value = false;
  error.value = '';
}

function onPresetChange(next: PresetKey): void {
  preset.value = next;
  const d = PRESET_DEFAULTS[next];
  algorithm.value = d.algorithm;
  valueFn.value = d.valueFn;
  useForwardFilter.value = d.useForwardFilter;
  preventRepeatMolInTrees.value = d.preventRepeatMolInTrees;
  andNodeCostFnClass.value = d.andNodeCostFnClass;
  mctsBoundConstant.value = MCTS_DEFAULTS.mctsBoundConstant;
  mctsBoundFunction.value = MCTS_DEFAULTS.mctsBoundFunction;
  mctsValueConstant.value = MCTS_DEFAULTS.mctsValueConstant;
  mctsMinNumVisitToExpand.value = MCTS_DEFAULTS.mctsMinNumVisitToExpand;
  pdvnCDead.value = PDVN_DEFAULTS.pdvnCDead;
  pdvnBoundConstant.value = PDVN_DEFAULTS.pdvnBoundConstant;
  pdvnValueSynConstant.value = PDVN_DEFAULTS.pdvnValueSynConstant;
  pdvnAndCostConstant.value = PDVN_DEFAULTS.pdvnAndCostConstant;
}

function modelStateText(item: InferModelItem): string {
  if (!item.installed) return '未安装';
  if (item.state === 'ready') return '已就绪';
  if (item.state === 'loading') return '加载中';
  return '未加载';
}

async function pollJob(publicId: string): Promise<void> {
  stopPolling();
  try {
    const record = await getJob(publicId);
    job.value = record;
    if (['done', 'failed', 'cancelled', 'stale'].includes(record.status)) {
      busy.value = false;
      if (record.status === 'failed') {
        error.value = record.errorText || '搜索失败';
      } else if (record.status === 'done') {
        routes.value = record.resultJson?.routes || [];
        startingMaterials.value = record.resultJson?.starting_materials || [];
        if (record.resultExpired && routes.value.length === 0) {
          error.value = '本次结果已超过保留时间并被清除，请重新搜索';
        }
      }
      return;
    }
    pollTimer = setTimeout(() => void pollJob(publicId), 1500);
  } catch (err) {
    busy.value = false;
    error.value = err instanceof Error ? err.message : '查询作业失败';
  }
}

async function startSearch(): Promise<void> {
  error.value = '';
  resetResult();
  if (!smiles.value.trim()) {
    error.value = '请先选择或绘制目标产物结构';
    return;
  }
  busy.value = true;
  try {
    const d = PRESET_DEFAULTS[preset.value];
    const payload: { kind: 'search'; smiles: string; [key: string]: unknown } = {
      kind: 'search',
      smiles: smiles.value.trim(),
      preset: preset.value,
      max_routes: maxRoutes.value,
      max_calls: maxCalls.value,
      time_limit: timeLimit.value,
      max_depth: maxDepth.value,
      max_heavy_atoms: maxHeavyAtoms.value
    };
    if (model.value) payload.model = model.value;
    // 仅发送与预设不同的显式覆盖项，避免隐藏默认值覆盖档位
    if (algorithm.value !== d.algorithm) payload.algorithm = algorithm.value;
    if (valueFn.value !== d.valueFn) payload.value_fn = valueFn.value;
    if (useForwardFilter.value !== d.useForwardFilter) payload.use_forward_filter = useForwardFilter.value;
    if (preventRepeatMolInTrees.value !== d.preventRepeatMolInTrees) payload.prevent_repeat_mol_in_trees = preventRepeatMolInTrees.value;
    if (andNodeCostFnClass.value !== d.andNodeCostFnClass) payload.and_node_cost_fn_class = andNodeCostFnClass.value;
    if (stopOnFirstSolution.value) payload.stop_on_first_solution = true;
    if (expandPurchasableTarget.value) payload.expand_purchasable_target = true;
    if (removeStereoFromTargets.value) payload.remove_stereo_from_targets = true;
    if (limitIterations.value !== 1_000_000) payload.limit_iterations = limitIterations.value;
    if (limitGraphNodes.value !== 100_000_000) payload.limit_graph_nodes = limitGraphNodes.value;
    if (preset.value === 'mcts') {
      if (mctsBoundConstant.value !== MCTS_DEFAULTS.mctsBoundConstant) payload.mcts_bound_constant = mctsBoundConstant.value;
      if (mctsBoundFunction.value !== MCTS_DEFAULTS.mctsBoundFunction) payload.mcts_bound_function = mctsBoundFunction.value;
      if (mctsValueConstant.value !== MCTS_DEFAULTS.mctsValueConstant) payload.mcts_value_constant = mctsValueConstant.value;
      if (mctsMinNumVisitToExpand.value !== MCTS_DEFAULTS.mctsMinNumVisitToExpand) payload.mcts_min_num_visit_to_expand = mctsMinNumVisitToExpand.value;
    }
    if (preset.value === 'pdvn') {
      if (pdvnCDead.value !== PDVN_DEFAULTS.pdvnCDead) payload.pdvn_c_dead = pdvnCDead.value;
      if (pdvnBoundConstant.value !== PDVN_DEFAULTS.pdvnBoundConstant) payload.pdvn_bound_constant = pdvnBoundConstant.value;
      if (pdvnValueSynConstant.value !== PDVN_DEFAULTS.pdvnValueSynConstant) payload.pdvn_value_syn_constant = pdvnValueSynConstant.value;
      if (pdvnAndCostConstant.value !== PDVN_DEFAULTS.pdvnAndCostConstant) payload.pdvn_and_cost_constant = pdvnAndCostConstant.value;
    }
    if (saveResult.value) payload.save_result = true;
    const created = await submitJob(payload);
    job.value = created;
    if (['done', 'failed', 'cancelled'].includes(created.status)) {
      busy.value = false;
      if (created.status === 'failed') error.value = created.errorText || '提交搜索失败';
      else if (created.status === 'done') {
        routes.value = created.resultJson?.routes || [];
        startingMaterials.value = created.resultJson?.starting_materials || [];
      }
      return;
    }
    pollTimer = setTimeout(() => void pollJob(created.publicId), 1200);
  } catch (err) {
    busy.value = false;
    error.value = err instanceof Error ? err.message : '提交搜索失败（需登录并连接服务器）';
  }
}

async function cancelSearch(): Promise<void> {
  if (!job.value) return;
  try {
    await cancelJob(job.value.publicId);
  } catch {
    // 忽略取消失败，停止轮询即可
  }
  stopPolling();
  busy.value = false;
  job.value = { ...job.value, status: 'cancelled' };
}

async function adoptRoute(route: RouteCandidate): Promise<void> {
  if (!route.steps?.length || adopting.value) return;
  adopting.value = true;
  error.value = '';
  try {
    for (const step of route.steps) {
      await store.createStep(props.routeId, {
        productSmiles: step.product,
        productName: '',
        reactantsJson: (step.reactants || []).map(smiles => ({ smiles }))
      });
    }
    emit('adopted', route.steps.length);
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '采用路线失败';
  } finally {
    adopting.value = false;
  }
}

function close(): void {
  stopPolling();
  emit('close');
}

onUnmounted(() => {
  stopPolling();
});
</script>

<template>
  <div
    v-if="open"
    class="sheet-backdrop"
    @click.self="close"
  >
    <section
      class="sheet"
      role="dialog"
      aria-modal="true"
      aria-label="AI 多步路线搜索"
      @click.stop
    >
      <div class="sheet-handle" />
      <header class="sheet-head">
        <div>
          <h2 class="sheet-title">AI 多步路线搜索</h2>
          <div class="caption">从目标产物逆向规划完整合成路线</div>
        </div>
        <button
          class="icon-close"
          type="button"
          aria-label="关闭"
          @click="close"
        >
          <X :size="18" :stroke-width="1.6" />
        </button>
      </header>

      <div class="method-list">
        <div class="field">
          <label>目标产物结构</label>
          <div
            v-if="smiles"
            class="route-ai-structure"
          >
            <div class="route-ai-structure__thumb">
              <StructurePreview
                :smiles="smiles"
                crisp
              />
            </div>
            <div class="stack-sm route-ai-structure__text">
              <strong>{{ generateCompoundName(smiles) || '目标产物' }}</strong>
              <span class="caption mono">{{ smiles }}</span>
            </div>
          </div>
          <div
            v-else
            class="caption"
          >
            当前项目还没有目标产物结构，请先选择或绘制。
          </div>
          <button
            class="btn btn--sm"
            type="button"
            @click="pickOpen = !pickOpen"
          >
            {{ pickOpen ? '收起结构选择' : '更换产物结构' }}
          </button>
          <StructurePicker
            v-if="pickOpen"
            :current-smiles="smiles"
            @select="onStructurePicked"
          />
        </div>

        <div class="field">
          <label>搜索预设</label>
          <div class="preset-grid">
            <button
              v-for="(item, key) in PRESET_DEFAULTS"
              :key="key"
              class="preset-card"
              :class="{ 'is-active': preset === key }"
              type="button"
              @click="onPresetChange(key as PresetKey)"
            >
              <span class="preset-card__name">{{ item.label }}</span>
              <span class="preset-card__desc">{{ item.desc }}</span>
            </button>
          </div>
          <div class="caption">
            所有预设共用同一常驻进程与已加载模型，无需启动或卸载；可在高级参数中逐项覆盖。
          </div>
        </div>

        <div class="field">
          <label>逆合成模型</label>
          <select
            v-model="model"
            class="select"
          >
            <option value="">
              自动 · 默认模型{{ defaultModel ? `（${defaultModel}）` : '' }}
            </option>
            <option
              v-for="item in models"
              :key="item.key"
              :value="item.key"
              :disabled="!item.installed"
            >
              {{ item.label }} · {{ modelStateText(item) }}
            </option>
          </select>
          <div
            v-if="model && !availableModels.includes(model)"
            class="caption"
          >
            该模型尚未就绪，常驻引擎会自动加载（首次约 1~2 分钟）。
          </div>
        </div>

        <div class="params-grid">
          <div class="field">
            <label>最多路线数</label>
            <input
              v-model.number="maxRoutes"
              class="input"
              type="number"
              min="1"
              max="20"
            >
          </div>
          <div class="field">
            <label>模型调用上限</label>
            <input
              v-model.number="maxCalls"
              class="input"
              type="number"
              min="5"
              max="400"
            >
          </div>
          <div class="field">
            <label>时间上限（秒）</label>
            <input
              v-model.number="timeLimit"
              class="input"
              type="number"
              min="10"
              max="600"
            >
          </div>
          <div class="field">
            <label>最大逆推深度</label>
            <input
              v-model.number="maxDepth"
              class="input"
              type="number"
              min="1"
              max="8"
            >
          </div>
        </div>

        <button
          class="btn btn--sm"
          type="button"
          @click="advancedOpen = !advancedOpen"
        >
          <ChevronDown :size="14" />
          {{ advancedOpen ? '收起高级参数' : '高级参数' }}
        </button>

        <div
          v-if="advancedOpen"
          class="stack-sm"
        >
          <div class="params-grid">
            <div class="field">
              <label>起始物料重原子上限</label>
              <input
                v-model.number="maxHeavyAtoms"
                class="input"
                type="number"
                min="1"
                max="40"
              >
            </div>
            <div class="field">
              <label>搜索算法</label>
              <select
                v-model="algorithm"
                class="select"
              >
                <option value="retro_star">retro_star</option>
                <option value="bfs">bfs</option>
                <option value="mcts">mcts（MolSetGraph）</option>
                <option value="pdvn">pdvn（AndOrGraph）</option>
              </select>
            </div>
            <div class="field">
              <label>节点估值</label>
              <select
                v-model="valueFn"
                class="select"
              >
                <option value="constant">constant</option>
                <option value="complexity">complexity</option>
              </select>
            </div>
            <div class="field">
              <label>AND 节点代价</label>
              <select
                v-model="andNodeCostFnClass"
                class="select"
              >
                <option value="ReactionModelLogProbCost">ReactionModelLogProbCost</option>
                <option value="ConstantNodeEvaluator">ConstantNodeEvaluator</option>
              </select>
            </div>
            <div class="field">
              <label>迭代上限</label>
              <input
                v-model.number="limitIterations"
                class="input"
                type="number"
                min="1"
                max="10000000"
              >
            </div>
            <div class="field">
              <label>图节点上限</label>
              <input
                v-model.number="limitGraphNodes"
                class="input"
                type="number"
                min="1"
                max="1000000000"
              >
            </div>
          </div>
          <div class="checkbox-grid">
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="useForwardFilter"
                type="checkbox"
                :disabled="preset === 'mcts' || preset === 'pdvn'"
              >
              <span>正向模型可行性过滤{{ preset === 'mcts' || preset === 'pdvn' ? '（此预设不支持）' : '' }}</span>
            </label>
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="preventRepeatMolInTrees"
                type="checkbox"
              >
              <span>禁止树内重复分子</span>
            </label>
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="stopOnFirstSolution"
                type="checkbox"
              >
              <span>找到首条路线即停止</span>
            </label>
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="expandPurchasableTarget"
                type="checkbox"
              >
              <span>目标可购买仍展开</span>
            </label>
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="removeStereoFromTargets"
                type="checkbox"
              >
              <span>去掉目标立体化学</span>
            </label>
            <label class="row t-12 muted checkbox-row">
              <input
                v-model="saveResult"
                type="checkbox"
              >
              <span>保存本次结果到云端</span>
            </label>
          </div>
          <div
            v-if="preset === 'mcts'"
            class="params-grid"
          >
            <div class="field">
              <label>P-UCB 探索常数</label>
              <input
                v-model.number="mctsBoundConstant"
                class="input"
                type="number"
                min="0.01"
                max="100"
                step="0.1"
              >
            </div>
            <div class="field">
              <label>上界函数</label>
              <select
                v-model="mctsBoundFunction"
                class="select"
              >
                <option value="pucb_bound">pucb_bound</option>
                <option value="uct_bound">uct_bound</option>
              </select>
            </div>
            <div class="field">
              <label>节点价值常数</label>
              <input
                v-model.number="mctsValueConstant"
                class="input"
                type="number"
                min="-100"
                max="100"
                step="0.1"
              >
            </div>
            <div class="field">
              <label>展开前最小访问数</label>
              <input
                v-model.number="mctsMinNumVisitToExpand"
                class="input"
                type="number"
                min="1"
                max="100"
              >
            </div>
          </div>
          <div
            v-if="preset === 'pdvn'"
            class="params-grid"
          >
            <div class="field">
              <label>死胡同代价 c_dead</label>
              <input
                v-model.number="pdvnCDead"
                class="input"
                type="number"
                min="0"
                max="100"
                step="0.5"
              >
            </div>
            <div class="field">
              <label>选择上界常数</label>
              <input
                v-model.number="pdvnBoundConstant"
                class="input"
                type="number"
                min="0.01"
                max="1000"
                step="1"
              >
            </div>
            <div class="field">
              <label>可合成性估值常数</label>
              <input
                v-model.number="pdvnValueSynConstant"
                class="input"
                type="number"
                min="-100"
                max="100"
                step="0.1"
              >
            </div>
            <div class="field">
              <label>反应代价常数</label>
              <input
                v-model.number="pdvnAndCostConstant"
                class="input"
                type="number"
                min="-100"
                max="100"
                step="0.1"
              >
            </div>
          </div>
        </div>

        <div class="row row--wrap">
          <button
            class="btn btn--primary"
            type="button"
            :disabled="busy"
            @click="startSearch"
          >
            <LoaderCircle
              v-if="busy"
              :size="14"
              class="spin"
            />
            <Sparkles
              v-else
              :size="14"
            />
            {{ busy ? '搜索中…' : '开始搜索' }}
          </button>
          <button
            v-if="busy"
            class="btn"
            type="button"
            @click="cancelSearch"
          >
            取消
          </button>
          <span
            v-if="job"
            class="caption"
          >
            状态：{{ job.status }} · {{ job.progressJson?.phase || '' }}
            <template v-if="job.progressJson?.percent">
              · {{ Math.round(job.progressJson.percent) }}%
            </template>
          </span>
        </div>

        <div
          v-if="error"
          class="error-text"
        >
          {{ error }}
        </div>

        <div
          v-if="job?.resultJson?.preset || job?.resultJson?.search_seconds"
          class="caption"
        >
          预设：{{ job.resultJson.preset || preset }} · 模型：{{ job.resultJson.model || model || defaultModel }}
          <template v-if="job.resultJson.algorithm">
            · {{ job.resultJson.algorithm }}/{{ job.resultJson.value_fn }}
          </template>
          <template v-if="job.resultJson.graph_type">
            · {{ job.resultJson.graph_type }}
          </template>
          <template v-if="job.resultJson.search_seconds">
            · 搜索 {{ job.resultJson.search_seconds.toFixed(1) }} 秒
          </template>
        </div>

        <div
          v-if="routes.length > 0"
          class="stack"
          style="gap: 10px"
        >
          <div class="caption">共 {{ routes.length }} 条候选路线（按总概率排序）</div>
          <div
            v-for="(route, idx) in routes"
            :key="idx"
            class="route-result"
          >
            <div class="row row--between row--wrap">
              <strong>路线 {{ idx + 1 }}</strong>
              <div class="row">
                <span class="chip">{{ route.num_steps }} 步</span>
                <span
                  v-if="route.total_probability"
                  class="chip chip--primary"
                >
                  {{ Math.round(route.total_probability * 100) }}%
                </span>
              </div>
            </div>
            <div
              v-for="(step, sIdx) in route.steps"
              :key="sIdx"
              class="route-result__step"
            >
              <span class="caption">{{ sIdx + 1 }}.</span>
              <div class="mono">
                {{ step.reactants_joined || (step.reactants || []).join(' + ') }} → {{ step.product }}
              </div>
            </div>
            <div class="row">
              <button
                class="btn btn--primary btn--sm"
                type="button"
                :disabled="adopting"
                @click="adoptRoute(route)"
              >
                采用此路线（创建 {{ route.num_steps }} 个步骤）
              </button>
            </div>
          </div>
        </div>
        <div
          v-if="job?.status === 'done' && routes.length === 0"
          class="empty"
        >
          <template v-if="job.resultExpired">
            本次结果已超过保留时间并被清除，请重新搜索
          </template>
          <template v-else>
            没有返回候选路线，可增大模型调用上限或时间上限再试
          </template>
        </div>

        <div
          v-if="startingMaterials.length > 0"
          class="caption"
        >
          起始物料：{{ startingMaterials.join(' · ') }}
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
  background: rgba(15, 23, 42, 0.4);
  animation: fade-in 0.18s ease;
}

.sheet {
  width: 100%;
  max-width: 620px;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 10px 16px calc(18px + env(safe-area-inset-bottom));
  border: 1px solid var(--border-strong);
  border-bottom: 0;
  border-radius: 22px 22px 0 0;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(26px) saturate(170%);
  -webkit-backdrop-filter: blur(26px) saturate(170%);
  animation: sheet-up 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
}

.sheet-handle {
  width: 34px;
  height: 4px;
  flex-shrink: 0;
  margin: 0 auto;
  border-radius: 999px;
  background: var(--border-strong);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.sheet-title {
  margin: 0 0 2px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.icon-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.icon-close:hover {
  background: var(--surface-subtle);
  color: var(--text);
}

.method-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preset-grid,
.params-grid,
.checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.preset-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  text-align: left;
  cursor: pointer;
}

.preset-card.is-active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.preset-card__name {
  font-size: 13px;
  font-weight: 600;
}

.preset-card__desc {
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.4;
}

.checkbox-row {
  align-items: center;
  gap: 6px;
  padding-bottom: 8px;
}

.route-ai-structure {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  margin-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--chem-bg);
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

.route-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
  border: 1px solid var(--rs-border);
}

.route-result__step {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  font-size: 12px;
  word-break: break-all;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes sheet-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (min-width: 640px) {
  .preset-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }

  .sheet {
    max-height: 84dvh;
    padding: 16px 18px 18px;
    border: 1px solid var(--border-strong);
    border-radius: 20px;
  }

  .sheet-handle {
    display: none;
  }
}
</style>
