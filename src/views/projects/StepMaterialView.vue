<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MapPin,
  Save,
  Search,
  ShieldAlert,
  Trash2
} from '@lucide/vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { checkRestricted } from '@/api/retrosyn';
import { useRetrosynStore } from '@/stores/retrosyn';
import { COMMON_REAGENTS, type CommonReagent } from '@/local/reagents';
import { generateCompoundName, isPlaceholderCompoundName, localMolecularInfo } from '@/utils/chemName';
import type { StructurePick } from '@/utils/structurePick';
import type { Reagent, StepConditions, StoichRow } from '@/local/types';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const stepId = computed(() => String(route.params.stepId || ''));
const step = computed(() => store.steps.find(item => item.id === stepId.value));
const projectId = computed(() => step.value?.projectId || '');

type Tab = 'basic' | 'identity' | 'amount' | 'library';
const tab = ref<Tab>('basic');

/* ---------------- 表单状态 ---------------- */
const materialId = ref('');
const name = ref('');
const cas = ref('');
const smiles = ref('');
const role = ref('底物');
const mw = ref<number | undefined>(undefined);
const density = ref<number | undefined>(undefined);
const purity = ref<number | undefined>(100);
const equiv = ref<number>(1);
const unit = ref<'mg' | 'g' | 'mL'>('mg');
const concentration = ref<number | undefined>(undefined);
const concentrationUnit = ref<'mol/L' | '%'>('mol/L');
const massMg = ref<number | undefined>(undefined);
const note = ref('');
const location = ref('');
const source = ref<'manual' | 'builtin' | 'draw' | 'photo'>('manual');

const message = ref('');
const error = ref('');

const roles = ['底物', '试剂', '溶剂', '催化剂', '碱', '酸', '添加剂'];

/* ---------------- 结构来源：从库里搜 / 画结构式 / 拍照识别 ---------------- */
const parseStatus = ref<'idle' | 'ok' | 'offline'>('idle');
const formula = ref('');
const parsedMw = ref<number | undefined>(undefined);

/** 已按当前结构生成过自动名称（用户未手动改过名称） */
const autoNamed = ref(false);
/** 用户是否手动改过物料名称（改过后结构变化不覆盖名称） */
const nameTouched = ref(false);

function applyAutoName(): void {
  const structure = smiles.value.trim();
  if (!structure) return;
  if (!isPlaceholderCompoundName(name.value, structure)) return;
  const generated = generateCompoundName(structure);
  if (!generated) return;
  name.value = generated;
  autoNamed.value = true;
}

function clearAutoFlag(): void {
  autoNamed.value = false;
  nameTouched.value = true;
}

/** 应用结构选择（库中选取 / 画板绘制 / 拍照匹配） */
function onPickStructure(pick: StructurePick): void {
  parseStatus.value = pick.offline ? 'offline' : 'ok';
  smiles.value = pick.smiles;
  formula.value = pick.formula || localMolecularInfo(pick.smiles)?.formula || '';
  parsedMw.value = pick.molecularWeight ?? localMolecularInfo(pick.smiles)?.molecularWeight;
  const fromLibrary = pick.source === 'library' || pick.source === 'photo';
  if (fromLibrary) {
    // 库中条目带名称、CAS 与理化参数，直接带入
    if (pick.name) {
      name.value = pick.name;
      autoNamed.value = false;
      nameTouched.value = false;
    }
    if (pick.cas) cas.value = pick.cas;
    if (pick.mw !== undefined) mw.value = pick.mw;
    else if (parsedMw.value && !mw.value) mw.value = Number(parsedMw.value.toFixed(2));
    if (pick.density !== undefined) density.value = pick.density;
    if (pick.purity !== undefined) purity.value = pick.purity;
    if (pick.unit) unit.value = pick.unit;
    if (pick.role) role.value = pick.role;
    if (pick.location) location.value = pick.location;
    if (pick.note !== undefined && !note.value.trim()) note.value = pick.note;
    source.value = pick.source === 'photo' ? 'photo' : pick.builtin ? 'builtin' : 'manual';
  } else {
    // 画板绘制：仅在名称为空 / 占位时自动命名，并估算分子量
    if (parsedMw.value && !mw.value) mw.value = Number(parsedMw.value.toFixed(2));
    parseStatus.value = pick.offline ? 'offline' : 'ok';
    source.value = 'draw';
    if (!nameTouched.value) {
      const generated = generateCompoundName(pick.smiles);
      if (generated) {
        name.value = generated;
        autoNamed.value = true;
      }
    }
  }
}

function onPickOcr(payload: { text: string; cas: string; name: string }): void {
  if (payload.cas && !cas.value) cas.value = payload.cas;
  if (payload.name && !name.value.trim()) name.value = payload.name;
}

/* ---------------- 管制检查 ---------------- */
const checking = ref(false);
const checkResult = ref<{ blocked: boolean; matches: Array<{ name: string }> } | null>(null);
const checkError = ref('');

async function runCheck(): Promise<void> {
  checkError.value = '';
  checkResult.value = null;
  if (!name.value.trim() && !smiles.value.trim() && !cas.value.trim()) {
    checkError.value = '请填写名称、CAS 或先选择 / 绘制结构式';
    return;
  }
  checking.value = true;
  try {
    checkResult.value = await checkRestricted({
      name: name.value,
      smiles: smiles.value,
      cas: cas.value
    });
  } catch (err) {
    checkError.value = err instanceof Error ? err.message : '检查失败（需登录并连接服务器）';
  } finally {
    checking.value = false;
  }
}

/* ---------------- 常用物料库 ---------------- */
const libraryKeyword = ref('');
const library = computed(() => {
  const q = libraryKeyword.value.trim().toLowerCase();
  const list = [...store.reagents].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!q) return list;
  return list.filter(item =>
    [item.name, item.cas || '', item.role || '', item.location || ''].some(v =>
      v.toLowerCase().includes(q)
    )
  );
});

const builtinList = computed(() => {
  const q = libraryKeyword.value.trim().toLowerCase();
  if (!q) return COMMON_REAGENTS;
  return COMMON_REAGENTS.filter(item =>
    [item.name, item.cas || '', item.smiles || ''].some(v => v.toLowerCase().includes(q))
  );
});

async function useBuiltin(item: CommonReagent): Promise<void> {
  autoNamed.value = false;
  nameTouched.value = false;
  name.value = item.name;
  cas.value = item.cas || '';
  smiles.value = item.smiles || '';
  mw.value = item.mw;
  density.value = item.density;
  purity.value = item.purity ?? 100;
  unit.value = item.kind === 'solvent' ? 'mL' : 'mg';
  role.value = item.kind === 'solvent' ? '溶剂' : item.kind === 'base' ? '碱' : item.kind === 'acid' ? '酸' : '试剂';
  note.value = '';
  location.value = '';
  source.value = 'builtin';
  parseStatus.value = item.smiles ? 'ok' : 'idle';
  tab.value = 'amount';
  message.value = `已载入内置试剂「${item.name}」`;
}

function applyReagent(item: Reagent): void {
  autoNamed.value = false;
  nameTouched.value = false;
  name.value = item.name;
  cas.value = item.cas || '';
  smiles.value = item.smiles || '';
  mw.value = item.mw;
  density.value = item.density;
  purity.value = item.purity ?? 100;
  unit.value = item.unit || 'mg';
  role.value = item.role || '试剂';
  note.value = item.note || '';
  location.value = item.location || '';
  source.value = item.source || 'manual';
  parseStatus.value = item.smiles ? 'ok' : 'idle';
  tab.value = 'amount';
  message.value = `已载入「${item.name}」`;
}

async function saveToLibrary(): Promise<void> {
  message.value = '';
  error.value = '';
  if (!name.value.trim()) applyAutoName();
  if (!name.value.trim()) {
    error.value = smiles.value.trim() ? '无法从当前结构生成名称，请手动填写物料名称' : '请先填写物料名称，或填写 / 绘制结构式后自动命名';
    return;
  }
  await store.saveReagent({
    name: name.value,
    smiles: smiles.value,
    cas: cas.value,
    mw: mw.value,
    density: density.value,
    purity: purity.value,
    unit: unit.value,
    role: role.value,
    note: note.value,
    location: location.value,
    source: source.value
  });
  message.value = '已保存到常用物料库';
}

async function removeReagent(item: Reagent): Promise<void> {
  if (!window.confirm(`确认从常用物料库删除「${item.name}」？`)) return;
  await store.deleteReagent(item.id);
}

/* ---------------- 保存到步骤投料 ---------------- */
const saving = ref(false);

function buildRow(): StoichRow {
  const generated = smiles.value.trim()
    ? generateCompoundName(smiles.value.trim())
    : '';
  return {
    id: materialId.value || `re_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.value.trim() || generated || smiles.value.trim() || '未命名物料',
    smiles: smiles.value.trim() || undefined,
    cas: cas.value.trim() || undefined,
    mw: mw.value,
    equiv: Number(equiv.value) || 0,
    purity: purity.value,
    density: density.value,
    unit: unit.value,
    role: role.value,
    concentration: concentration.value,
    concentrationUnit: concentrationUnit.value,
    massMg: massMg.value,
    note: note.value.trim() || undefined
  };
}

async function saveMaterial(): Promise<void> {
  message.value = '';
  error.value = '';
  if (!step.value) {
    error.value = '步骤不存在，无法保存投料';
    return;
  }
  if (!name.value.trim() && smiles.value.trim()) applyAutoName();
  if (!name.value.trim() && !smiles.value.trim() && !cas.value.trim()) {
    error.value = '请至少填写物料名称、CAS 或结构式';
    return;
  }
  saving.value = true;
  try {
    const rows = [...(step.value.conditionsJson?.stoich || [])];
    const row = buildRow();
    const index = rows.findIndex(r => r.id === materialId.value);
    if (index >= 0) rows[index] = row;
    else rows.push(row);
    const conditions: StepConditions = {
      ...(step.value.conditionsJson || {}),
      baseMmol: step.value.conditionsJson?.baseMmol ?? 1,
      stoich: rows
    };
    await store.saveConditions(stepId.value, conditions);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败';
    return;
  } finally {
    saving.value = false;
  }
  goBack();
}

function goBack(): void {
  if (step.value && projectId.value) {
    const routeId = step.value.routeId;
    void router.push({
      name: 'stepDetail',
      params: { projectId: projectId.value, routeId, stepId: stepId.value },
      query: { tab: 'conditions' }
    });
    return;
  }
  void router.push({ name: 'tools' });
}

function resetFromRoute(): void {
  autoNamed.value = false;
  nameTouched.value = false;
  message.value = '';
  error.value = '';
  checkResult.value = null;
  checkError.value = '';
  const query = route.query;
  const existingId = query.materialId ? String(query.materialId) : '';
  materialId.value = existingId;
  const existing = step.value?.conditionsJson?.stoich?.find(r => r.id === existingId);
  if (existing) {
    name.value = existing.name || '';
    cas.value = existing.cas || '';
    smiles.value = existing.smiles || '';
    role.value = existing.role || '底物';
    mw.value = existing.mw;
    density.value = existing.density;
    purity.value = existing.purity ?? 100;
    equiv.value = existing.equiv ?? 1;
    unit.value = existing.unit || 'mg';
    concentration.value = existing.concentration;
    concentrationUnit.value = existing.concentrationUnit || 'mol/L';
    massMg.value = existing.massMg;
    note.value = existing.note || '';
    parseStatus.value = existing.smiles ? 'ok' : 'idle';
    return;
  }
  // 从物料库新建：带预填参数
  const presetName = query.name ? String(query.name) : '';
  const presetSmiles = query.smiles ? String(query.smiles) : '';
  const presetCas = query.cas ? String(query.cas) : '';
  name.value = presetName;
  smiles.value = presetSmiles;
  cas.value = presetCas;
  mw.value = query.mw ? Number(query.mw) : undefined;
  density.value = query.density ? Number(query.density) : undefined;
  purity.value = query.purity ? Number(query.purity) : 100;
  equiv.value = query.equiv ? Number(query.equiv) : 1;
  unit.value = query.unit === 'g' || query.unit === 'mL' ? query.unit : 'mg';
  role.value = query.role ? String(query.role) : '底物';
  note.value = '';
  location.value = '';
  parseStatus.value = presetSmiles ? 'ok' : 'idle';
}

watch(
  () => [step.value?.id, route.query.materialId, route.query.name],
  () => {
    if (!store.ready) return;
    resetFromRoute();
  },
  { immediate: true }
);

onMounted(async () => {
  await store.init();
  resetFromRoute();
});

</script>

<template>
  <section class="page material-page">
    <div
      v-if="!step"
      class="empty"
    >
      <div>步骤不存在或已删除</div>
      <button
        class="btn btn--sm"
        type="button"
        @click="goBack"
      >
        返回
      </button>
    </div>

    <template v-else>
      <header class="material-head">
        <div class="stack-sm">
          <h1 class="material-title">
            {{ materialId ? '编辑物料' : '添加物料' }}
          </h1>
          <span class="caption">
            所属步骤：{{ step.productName || '未命名步骤' }}
          </span>
        </div>
        <div class="row">
          <button
            class="btn btn--sm"
            type="button"
            @click="goBack"
          >
            取消
          </button>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            :disabled="saving"
            @click="saveMaterial"
          >
            <Save :size="14" />
            {{ saving ? '保存中…' : '保存物料' }}
          </button>
        </div>
      </header>

      <div
        v-if="error"
        class="error-text"
      >
        {{ error }}
      </div>
      <div
        v-if="message"
        class="success-text"
      >
        {{ message }}
      </div>

      <div class="tabs-bar material-tabs">
        <button
          class="tab-btn"
          data-tab="basic"
          :class="{ 'is-active': tab === 'basic' }"
          type="button"
          @click="tab = 'basic'"
        >
          基本信息
        </button>
        <button
          class="tab-btn"
          data-tab="identity"
          :class="{ 'is-active': tab === 'identity' }"
          type="button"
          @click="tab = 'identity'"
        >
          结构 / CAS
        </button>
        <button
          class="tab-btn"
          data-tab="amount"
          :class="{ 'is-active': tab === 'amount' }"
          type="button"
          @click="tab = 'amount'"
        >
          投料参数
        </button>
        <button
          class="tab-btn"
          data-tab="library"
          :class="{ 'is-active': tab === 'library' }"
          type="button"
          @click="tab = 'library'"
        >
          物料库
        </button>
      </div>

      <!-- 基本信息 -->
      <article
        v-if="tab === 'basic'"
        class="glass-card stack"
      >
        <div class="field">
          <label for="m-name">物料名称</label>
          <input
            id="m-name"
            v-model="name"
            class="input"
            placeholder="留空则根据结构式自动命名，例如：水杨酸"
            @input="clearAutoFlag"
          >
          <span
            v-if="autoNamed"
            class="caption auto-name-tip"
          >已根据结构式自动生成名称「{{ name }}」，可手动修改</span>
          <span
            v-else-if="!name.trim() && smiles.trim()"
            class="caption"
          >名称留空，将自动命名为「{{ generateCompoundName(smiles) }}」</span>
        </div>
        <div class="field">
          <label>物料角色</label>
          <div class="chips-row material-roles">
            <button
              v-for="item in roles"
              :key="item"
              class="chip"
              :class="{ 'is-active': role === item }"
              type="button"
              @click="role = item"
            >
              {{ item }}
            </button>
          </div>
        </div>
        <div class="field">
          <label for="m-note">备注</label>
          <textarea
            id="m-note"
            v-model="note"
            class="textarea"
            rows="3"
            placeholder="批次、供应商、加料注意事项等"
          />
        </div>
        <div class="field">
          <label for="m-location">存放位置（选填，存入物料库时一并保存）</label>
          <input
            id="m-location"
            v-model="location"
            class="input"
            placeholder="如：A 柜 3 层 2 格"
          >
        </div>
        <div class="row row--wrap">
          <button
            class="btn btn--sm"
            type="button"
            @click="saveToLibrary"
          >
            存入常用物料库
          </button>
          <button
            class="btn btn--sm"
            type="button"
            @click="runCheck"
          >
            <ShieldAlert :size="14" />
            {{ checking ? '检查中…' : '管制物质检查' }}
          </button>
        </div>
        <div
          v-if="checkError"
          class="error-text"
        >
          {{ checkError }}
        </div>
        <div
          v-if="checkResult"
          :class="checkResult.blocked ? 'error-text' : 'success-text'"
        >
          {{ checkResult.blocked
            ? `命中管制范围：${checkResult.matches.map(m => m.name).join('、')}`
            : '未命中本地管制词表（仍请遵守当地法规）' }}
        </div>
      </article>

      <!-- 结构 / CAS -->
      <article
        v-else-if="tab === 'identity'"
        class="glass-card stack"
      >
        <div class="field">
          <label>结构来源</label>
          <StructurePicker
            :current-smiles="smiles"
            :current-name="name"
            @select="onPickStructure"
            @ocr="onPickOcr"
          />
        </div>

        <div class="field">
          <label for="m-cas">CAS 号</label>
          <input
            id="m-cas"
            v-model="cas"
            class="input mono"
            placeholder="例如：69-72-7"
          >
        </div>

        <div
          v-if="smiles"
          class="glass-card stack"
          style="gap: 10px"
        >
          <div class="row row--between row--wrap">
            <strong>结构预览</strong>
            <span
              v-if="parseStatus === 'ok'"
              class="chip chip--primary"
            >已解析</span>
            <span
              v-else-if="parseStatus === 'offline'"
              class="chip"
            >本地估算</span>
          </div>
          <StructurePreview
            v-if="smiles"
            :smiles="smiles"
            crisp
          />
          <div class="row row--wrap">
            <span
              v-if="formula"
              class="chip"
            >分子式 {{ formula }}</span>
            <span
              v-if="parsedMw"
              class="chip"
            >MW {{ parsedMw }}</span>
            <span
              v-if="smiles"
              class="chip chip--primary"
            >自动命名：{{ generateCompoundName(smiles) }}</span>
          </div>
        </div>
      </article>

      <!-- 投料参数 -->
      <article
        v-else-if="tab === 'amount'"
        class="glass-card stack"
      >
        <div class="row row--wrap material-fields">
          <div class="field">
            <label for="m-mw">分子量 MW</label>
            <input
              id="m-mw"
              v-model.number="mw"
              class="input"
              type="number"
              step="0.01"
              min="0"
              placeholder="138.12"
            >
          </div>
          <div class="field">
            <label for="m-purity">纯度 %</label>
            <input
              id="m-purity"
              v-model.number="purity"
              class="input"
              type="number"
              step="1"
              min="1"
              max="100"
              placeholder="100"
            >
          </div>
          <div class="field">
            <label for="m-density">密度 g/mL</label>
            <input
              id="m-density"
              v-model.number="density"
              class="input"
              type="number"
              step="0.01"
              min="0"
              placeholder="选填，液体用"
            >
          </div>
        </div>

        <div class="row row--wrap material-fields">
          <div class="field">
            <label for="m-equiv">当量</label>
            <input
              id="m-equiv"
              v-model.number="equiv"
              class="input"
              type="number"
              step="0.01"
              min="0"
            >
          </div>
          <div class="field">
            <label for="m-unit">投料单位</label>
            <select
              id="m-unit"
              v-model="unit"
              class="select"
            >
              <option value="mg">
                mg（质量）
              </option>
              <option value="g">
                g（质量）
              </option>
              <option value="mL">
                mL（体积，需密度）
              </option>
            </select>
          </div>
          <div class="field">
            <label for="m-conc">浓度（选填）</label>
            <div class="row">
              <input
                id="m-conc"
                v-model.number="concentration"
                class="input"
                type="number"
                step="0.01"
                min="0"
                placeholder="如 2.0"
              >
              <select
                v-model="concentrationUnit"
                class="select material-conc-unit"
                aria-label="浓度单位"
              >
                <option value="mol/L">
                  mol/L
                </option>
                <option value="%">
                  %
                </option>
              </select>
            </div>
          </div>
        </div>

        <div class="field">
          <label for="m-mass">已定质量 / 体积（选填，覆盖自动计算）</label>
          <input
            id="m-mass"
            v-model.number="massMg"
            class="input"
            type="number"
            step="0.1"
            min="0"
            placeholder="留空则由当量与基准 mmol 自动换算"
          >
        </div>

        <div class="caption">
          投料表按「当量 × 基准 mmol × MW ÷ 纯度」自动换算质量；液体可切到 mL（需密度）；溶液浓度用于说明配液信息。
        </div>
      </article>

      <!-- 物料库 -->
      <article
        v-else
        class="glass-card stack"
      >
        <div class="search-box">
          <Search
            :size="18"
            class="muted"
          />
          <input
            v-model="libraryKeyword"
            class="search-box__input"
            placeholder="搜索名称、CAS、角色或位置"
          >
        </div>
        <div class="caption">
          共 {{ library.length }} 条常用物料；点击「选用」会带入当前表单，点垃圾桶删除。
        </div>
        <div
          v-if="library.length === 0"
          class="empty"
        >
          {{ libraryKeyword ? '没有匹配的物料' : '物料库为空，可先在基本信息里存入物料' }}
        </div>
        <div
          v-else
          class="library-list"
        >
          <div
            v-for="item in library"
            :key="item.id"
            class="library-row"
          >
            <div class="library-row__structure">
              <StructurePreview
                v-if="item.smiles"
                :smiles="item.smiles"
                crisp
              />
              <div
                v-else
                class="library-row__no-structure"
              >
                无结构
              </div>
            </div>
            <div class="library-row__text">
              <strong>{{ item.name }}</strong>
              <span class="caption">
                {{ [item.cas, item.role, item.mw ? `MW ${item.mw}` : ''].filter(Boolean).join(' · ') || '未填写理化参数' }}
              </span>
              <span
                v-if="item.location"
                class="caption library-row__location"
              >
                <MapPin :size="11" />
                {{ item.location }}
              </span>
            </div>
            <div class="row">
              <button
                class="btn btn--sm"
                type="button"
                @click="applyReagent(item)"
              >
                选用
              </button>
              <button
                class="btn btn--ghost btn--sm btn--danger"
                type="button"
                aria-label="删除物料"
                @click="removeReagent(item)"
              >
                <Trash2 :size="14" />
              </button>
            </div>
          </div>
        </div>

        <div class="divider" />
        <strong class="t-14 fw-600">内置常用试剂 / 溶剂</strong>
        <div class="caption">
          共 {{ builtinList.length }} 条；点击「选用」直接带入表单的理化参数与结构式。
        </div>
        <div class="library-list">
          <div
            v-for="item in builtinList"
            :key="item.name"
            class="library-row"
          >
            <div class="library-row__structure">
              <StructurePreview
                v-if="item.smiles"
                :smiles="item.smiles"
                crisp
              />
              <div
                v-else
                class="library-row__no-structure"
              >
                无结构
              </div>
            </div>
            <div class="library-row__text">
              <strong>{{ item.name }}</strong>
              <span class="caption">
                {{ [item.cas, item.mw ? `MW ${item.mw}` : ''].filter(Boolean).join(' · ') }}
              </span>
            </div>
            <button
              class="btn btn--sm"
              type="button"
              @click="useBuiltin(item)"
            >
              选用
            </button>
          </div>
        </div>
      </article>
    </template>
  </section>
</template>

<style scoped>
.material-page {
  max-width: 880px;
}

.material-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.material-head .row {
  flex-shrink: 0;
}

.material-head .btn {
  white-space: nowrap;
}

.auto-name-tip {
  color: var(--success);
}

.material-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.material-tabs {
  width: 100%;
}

.material-tabs .tab-btn {
  flex: 1;
}

.material-fields {
  align-items: flex-end;
}

.material-roles {
  flex-wrap: wrap;
  overflow-x: visible;
  padding-bottom: 0;
}

.material-fields > .field {
  flex: 1;
  min-width: 130px;
}

.material-conc-unit {
  width: auto;
  min-width: 88px;
  flex-shrink: 0;
}

.material-photo {
  max-width: 100%;
  max-height: 220px;
  border: 1px solid var(--border);
  border-radius: 12px;
  object-fit: contain;
  background: var(--surface-subtle);
}

.material-ocr {
  margin: 0;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-subtle);
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}

.draw-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
}

.library-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}

.library-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
}

.library-row:last-child {
  border-bottom: 0;
}

.library-row__structure {
  width: 72px;
  height: 48px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--chem-bg);
}

.library-row__structure :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.library-row__structure :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.library-row__no-structure {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-tertiary);
  font-size: 11px;
}

.library-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.library-row__text strong {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-row__text .caption {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.library-row__location {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--text-muted);
}

@media (max-width: 520px) {
  .material-head {
    flex-direction: column;
  }

  .material-head .row {
    width: 100%;
  }

  .material-head .row .btn {
    flex: 1;
  }
}
</style>
