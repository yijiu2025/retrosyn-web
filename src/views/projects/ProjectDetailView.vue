<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Check,
  ChevronRight,
  Copy,
  ImageDown,
  LoaderCircle,
  Pencil,
  Plus,
  Share2,
  Star,
  X
} from '@lucide/vue';
import NewRouteSheet from '@/components/project/NewRouteSheet.vue';
import StructureEditor from '@/components/mol/StructureEditor.vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import ShareImageSheet from '@/components/share/ShareImageSheet.vue';
import { parseStructure } from '@/api/retrosyn';
import { ApiError } from '@/api/http/client';
import { useRetrosynStore } from '@/stores/retrosyn';
import { useUiStore } from '@/stores/ui';
import { generateCompoundName, localMolecularInfo } from '@/utils/chemName';
import type { ShareSpec } from '@/utils/shareImage';
import type { StructurePick } from '@/utils/structurePick';
import type { RouteRecord } from '@/local/types';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();
const ui = useUiStore();

const projectId = computed(() => String(route.params.projectId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const routes = computed(() => store.routes.filter(item => item.projectId === projectId.value));

const showCreate = ref(false);
const copied = ref('');
const toastText = ref('');
const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false);
const offlineDismissed = ref(false);
const offlineBannerVisible = computed(() => isOffline.value && !offlineDismissed.value);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function onOnline(): void {
  isOffline.value = false;
  offlineDismissed.value = false;
}

function onOffline(): void {
  isOffline.value = true;
  offlineDismissed.value = false;
}

function showToast(message: string): void {
  toastText.value = message;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText.value = '';
  }, 2100);
}

/* ---------- 状态 / 模式标签 ---------- */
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

const statusTone = computed(() => {
  const status = project.value?.status || 'active';
  if (status === 'completed') return 'success';
  if (status === 'archived') return 'muted';
  return 'accent';
});

/* ---------- 路线统计 ---------- */
function stepCount(routeId: string): number {
  return store.steps.filter(step => step.routeId === routeId).length;
}

function experimentCount(routeId: string): number {
  const stepIds = new Set(store.steps.filter(step => step.routeId === routeId).map(step => step.id));
  return store.experiments.filter(exp => exp.stepId && stepIds.has(exp.stepId)).length;
}

function formatTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function openRoute(id: string): void {
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: id }
  });
}

function onRouteCreated(created: { id: string }, aiMode: 'single' | 'multi' | ''): void {
  showCreate.value = false;
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: created.id },
    query: aiMode === 'multi' ? { multi: '1' } : aiMode === 'single' ? { ai: '1' } : undefined
  });
}

/* ---------- 复制 ---------- */
async function copyText(label: string, text?: string): Promise<void> {
  if (!text) return;
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // 无剪贴板权限时仍然给出反馈
  }
  copied.value = label;
  showToast(`已复制 ${label}`);
  setTimeout(() => {
    if (copied.value === label) copied.value = '';
  }, 1500);
}

/* ---------- 收藏 ---------- */
async function toggleFavorite(): Promise<void> {
  if (!project.value) return;
  const next = !project.value.favorite;
  await store.updateProject(project.value.id, { favorite: next });
  showToast(next ? '已收藏项目' : '已取消收藏');
}

/* ---------- 编辑目标：全屏画板（默认）+ 名称 / CAS 信息表单 ---------- */
const editing = ref(false);
const editName = ref('');
const editCas = ref('');
const editSmiles = ref('');
const editError = ref('');
const editNote = ref('');
const saving = ref(false);
/** 信息表单中结构来源：库中选取 / 画板 / 拍照 */
const editStructureSource = ref<'library' | 'draw' | 'photo'>('library');
/** 用户是否手动改过目标名称 */
const editNameTouched = ref(false);

const editorRef = ref<InstanceType<typeof StructureEditor> | null>(null);
const drawMounted = ref(false);
const drawFullscreen = ref(false);
const drawError = ref('');
const drawBusy = ref(false);

async function enterLandscapeFullscreen(): Promise<void> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // 不支持全屏 API 时使用 CSS 全屏覆盖层
  }
  try {
    const orientation = screen.orientation as unknown as {
      lock?: (value: string) => Promise<void>;
    };
    if (orientation?.lock) await orientation.lock('landscape');
  } catch {
    // 忽略横屏锁定失败
  }
}

async function exitLandscapeFullscreen(): Promise<void> {
  try {
    const orientation = screen.orientation as unknown as { unlock?: () => void };
    orientation?.unlock?.();
  } catch {
    // 忽略
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // 忽略
  }
}

function resetEditFields(): void {
  if (!project.value) return;
  editName.value = project.value.targetName || '';
  editCas.value = project.value.targetCas || '';
  editSmiles.value = project.value.targetSmiles;
  editError.value = '';
  editNote.value = '';
  editStructureSource.value = 'library';
  editNameTouched.value = false;
}

function closeEdit(): void {
  if (saving.value || drawBusy.value) return;
  editing.value = false;
  editError.value = '';
}

/** 「编辑目标」入口：直接打开全屏结构式画板并载入当前结构 */
function openEditTarget(): void {
  if (!project.value) return;
  resetEditFields();
  void openEditDraw();
}

async function openEditDraw(): Promise<void> {
  if (!project.value || drawBusy.value) return;
  editing.value = false;
  drawError.value = '';
  drawMounted.value = true;
  drawFullscreen.value = true;
  await enterLandscapeFullscreen();
}

function closeEditDraw(): void {
  drawFullscreen.value = false;
  drawMounted.value = false;
  drawError.value = '';
  void exitLandscapeFullscreen();
}

/** 画板顶栏「名称 / CAS」：读取当前画布结构后切到信息表单 */
async function editDrawToInfo(): Promise<void> {
  const editor = editorRef.value;
  if (editor && project.value) {
    try {
      const drawn = (await editor.getSmiles()).trim();
      if (drawn) {
        editSmiles.value = drawn;
        editStructureSource.value = 'library';
      }
    } catch {
      // 读取失败时沿用当前结构
    }
  }
  closeEditDraw();
  editing.value = true;
}

/** 画板顶栏「完成」：读取结构并直接保存 */
async function confirmEditDraw(): Promise<void> {
  drawError.value = '';
  const editor = editorRef.value;
  if (!editor) {
    drawError.value = '画板尚未加载完成';
    return;
  }
  drawBusy.value = true;
  try {
    const drawn = (await editor.getSmiles()).trim();
    if (!drawn) {
      drawError.value = '画布为空，请先绘制结构后再确认';
      return;
    }
    editSmiles.value = drawn;
    await persistEdit();
  } catch (err) {
    drawError.value = err instanceof Error ? err.message : '读取结构失败';
  } finally {
    drawBusy.value = false;
  }
}

function isClientError(err: unknown): boolean {
  return err instanceof ApiError && err.code >= 400 && err.code < 500;
}

/** 把编辑结果写回项目；失败时把错误显示在画板或表单里 */
async function persistEdit(): Promise<boolean> {
  if (!project.value || saving.value) return false;
  editError.value = '';
  editNote.value = '';
  const smiles = editSmiles.value.trim();
  if (!smiles) {
    editError.value = '请先选择或绘制目标产物结构式';
    return false;
  }
  const smilesChanged = smiles !== project.value.targetSmiles;
  const typedName = editName.value.trim();
  const nameChanged = typedName !== (project.value.targetName || '');
  saving.value = true;
  try {
    let finalSmiles = smiles;
    let formula: string | undefined;
    let molecularWeight: number | undefined;
    if (smilesChanged) {
      try {
        const res = await parseStructure(smiles);
        if (res.ok) {
          finalSmiles = res.canonical_smiles || res.smiles || smiles;
          formula = res.formula || undefined;
          molecularWeight = res.molecular_weight;
        } else {
          editError.value = res.error || '结构无法解析';
          return false;
        }
      } catch (err) {
        if (isClientError(err) && !(err instanceof ApiError && (err.code === 401 || err.code === 403))) {
          editError.value = err instanceof Error ? err.message : '结构无法解析';
          return false;
        }
        editNote.value = '未连接服务器，已保留本地结构（分子式 / 分子量按本地规则估算）';
        const local = localMolecularInfo(finalSmiles);
        formula = local?.formula;
        molecularWeight = local?.molecularWeight;
      }
    }
    // 结构变化且名称此前为自动生成 / 留空时，自动同步化合物名称
    let finalName = typedName;
    if (!typedName || (project.value.nameAuto && !nameChanged)) {
      finalName = generateCompoundName(finalSmiles, typedName || project.value.targetName);
    }
    const patch: {
      targetName?: string;
      targetCas?: string;
      targetSmiles: string;
      formula?: string;
      molecularWeight?: number;
    } = {
      targetName: finalName || undefined,
      targetCas: editCas.value.trim() || undefined,
      targetSmiles: finalSmiles
    };
    if (formula) patch.formula = formula;
    if (molecularWeight !== undefined) patch.molecularWeight = molecularWeight;
    await store.updateProject(project.value.id, patch);
    editName.value = finalName;
    closeEditDraw();
    editing.value = false;
    showToast(smilesChanged ? '目标产物结构已更新' : '已保存目标产物');
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : '保存失败';
    if (drawFullscreen.value) drawError.value = message;
    else editError.value = message;
    return false;
  } finally {
    saving.value = false;
  }
}

async function saveEdit(): Promise<void> {
  const ok = await persistEdit();
  if (!ok && drawFullscreen.value && editError.value) {
    drawError.value = editError.value;
    editError.value = '';
  }
}

/** 信息表单里选择结构（从库里搜 / 画结构式 / 拍照识别） */
function onEditStructurePicked(pick: StructurePick): void {
  editError.value = '';
  editNote.value = pick.offline ? '未连接服务器，已保留本地结构（分子式 / 分子量按本地规则估算）' : '';
  editSmiles.value = pick.smiles;
  editStructureSource.value = pick.source;
  const info = localMolecularInfo(pick.smiles);
  const generated = generateCompoundName(pick.smiles);
  if (pick.source === 'library' || pick.source === 'photo') {
    // 从库里选：带入名称与 CAS
    if (pick.name) {
      editName.value = pick.name;
      editNameTouched.value = false;
    } else if (!editName.value.trim()) {
      editName.value = generated;
    }
    if (pick.cas) editCas.value = pick.cas;
  } else if (!editNameTouched.value || !editName.value.trim()) {
    // 画板绘制：名称未手动改过或为空时同步自动命名
    editName.value = generated || info?.formula || editName.value;
    editNameTouched.value = false;
  }
}

/* ---------- 分享图片（结构式 / 路线） ---------- */
const shareOpen = ref(false);
const shareSpec = ref<ShareSpec | null>(null);

function openCompoundShare(): void {
  if (!project.value) return;
  shareSpec.value = {
    kind: 'compound',
    compound: {
      name: project.value.targetName || generateCompoundName(project.value.targetSmiles, project.value.name),
      smiles: project.value.targetSmiles,
      cas: project.value.targetCas,
      formula: project.value.formula,
      molecularWeight: project.value.molecularWeight
    }
  };
  shareOpen.value = true;
}

function openRouteShare(routeRecord: RouteRecord): void {
  if (!project.value) return;
  const routeSteps = store.steps
    .filter(step => step.routeId === routeRecord.id)
    .sort((a, b) => a.stepIndex - b.stepIndex);
  shareSpec.value = {
    kind: 'route',
    route: {
      projectName: project.value.name,
      routeName: routeRecord.name,
      description: routeRecord.description,
      targetName: project.value.targetName || project.value.name,
      targetSmiles: project.value.targetSmiles,
      targetCas: project.value.targetCas,
      steps: routeSteps.map(step => ({
        index: step.stepIndex,
        name: step.productName || generateCompoundName(step.productSmiles),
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
  shareOpen.value = true;
}

function closeShare(): void {
  shareOpen.value = false;
}

/* ---------- 删除项目（底部弹层 / 桌面弹窗） ---------- */
const confirmingDelete = ref(false);
const deleting = ref(false);

function startDelete(): void {
  confirmingDelete.value = true;
}

function closeDelete(): void {
  if (deleting.value) return;
  confirmingDelete.value = false;
}

async function deleteProject(): Promise<void> {
  if (!project.value || deleting.value) return;
  deleting.value = true;
  const name = project.value.targetName || project.value.name;
  try {
    await store.deleteProject(project.value.id);
    confirmingDelete.value = false;
    showToast(`已删除项目「${name}」`);
    void router.push({ name: 'projects' });
  } catch (err) {
    showToast(err instanceof Error ? err.message : '删除失败');
  } finally {
    deleting.value = false;
  }
}

/* ---------- 外部触发（顶栏「新建路线」「⋯ 菜单」） ---------- */
watch(
  () => ui.newRouteTick,
  () => {
    showCreate.value = true;
  }
);

watch(
  () => ui.editTargetTick,
  () => {
    if (project.value) openEditTarget();
  }
);

watch(
  () => ui.deleteProjectTick,
  () => {
    if (project.value) startDelete();
  }
);

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (shareOpen.value) {
    shareOpen.value = false;
    return;
  }
  if (showCreate.value) {
    showCreate.value = false;
    return;
  }
  if (drawFullscreen.value) {
    closeEditDraw();
    return;
  }
  if (editing.value) closeEdit();
  if (confirmingDelete.value) closeDelete();
}

onMounted(async () => {
  await store.init();
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  isOffline.value = !navigator.onLine;
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  if (toastTimer) clearTimeout(toastTimer);
  if (drawFullscreen.value) {
    drawFullscreen.value = false;
    drawMounted.value = false;
    void exitLandscapeFullscreen();
  }
});
</script>

<template>
  <section class="page project-detail">
    <div
      v-if="!project"
      class="empty"
    >
      项目不存在或已删除
    </div>

    <template v-else>
      <!-- 离线横幅：仅在浏览器确实离线时显示 -->
      <div
        v-if="offlineBannerVisible"
        class="offline-banner"
        role="status"
      >
        <span>当前处于离线模式 · 仅支持本地编辑与投料计算</span>
        <button
          class="offline-banner__close"
          type="button"
          @click="offlineDismissed = true"
        >
          关闭
        </button>
      </div>

      <!-- 目标产物卡片 -->
      <article
        class="card target-card"
        aria-label="目标产物"
      >
        <div class="chem-box target-chem">
          <StructurePreview
            :smiles="project.targetSmiles"
            crisp
          />
        </div>

        <div class="title-row">
          <div class="title-text">
            <div class="eyebrow">
              目标产物
            </div>
            <h1 class="compound-title">
              {{ project.targetName || project.name }}
            </h1>
          </div>
          <div class="title-actions">
            <span
              class="status-pill"
              :class="`status-pill--${statusTone}`"
            >
              <span class="status-dot" />
              {{ statusLabels[project.status] || project.status }}
            </span>
            <button
              class="star-btn"
              :class="{ active: project.favorite }"
              type="button"
              :aria-label="project.favorite ? '取消收藏' : '收藏'"
              :aria-pressed="Boolean(project.favorite)"
              @click="toggleFavorite"
            >
              <Star
                :size="16"
                :stroke-width="1.6"
                :fill="project.favorite ? 'currentColor' : 'none'"
              />
            </button>
          </div>
        </div>

        <!-- SMILES 紧凑条 -->
        <div class="smiles-bar">
          <span class="smiles-tag">SMILES</span>
          <span
            class="smiles-text"
            :title="project.targetSmiles"
          >{{ project.targetSmiles || '未填写' }}</span>
          <button
            class="inline-copy-btn"
            :class="{ copied: copied === 'SMILES' }"
            type="button"
            aria-label="复制 SMILES"
            @click="copyText('SMILES', project.targetSmiles)"
          >
            <Check
              v-if="copied === 'SMILES'"
              :size="14"
              :stroke-width="2"
            />
            <Copy
              v-else
              :size="14"
              :stroke-width="1.6"
            />
          </button>
        </div>

        <!-- 三列指标 -->
        <div class="metrics-grid">
          <div class="metric-cell">
            <span class="metric-label">CAS</span>
            <div class="metric-value mono">
              <span class="metric-text">{{ project.targetCas || '—' }}</span>
              <button
                v-if="project.targetCas"
                class="mini-copy"
                type="button"
                aria-label="复制 CAS"
                @click="copyText('CAS', project.targetCas)"
              >
                <Check
                  v-if="copied === 'CAS'"
                  :size="12.5"
                  :stroke-width="2"
                />
                <Copy
                  v-else
                  :size="12.5"
                  :stroke-width="1.6"
                />
              </button>
            </div>
          </div>
          <div class="metric-cell">
            <span class="metric-label">分子式</span>
            <div class="metric-value tabular">
              {{ project.formula || '—' }}
            </div>
          </div>
          <div class="metric-cell">
            <span class="metric-label">分子量</span>
            <div class="metric-value tabular">
              {{ project.molecularWeight ?? '—' }}
            </div>
          </div>
        </div>

        <div class="target-actions">
          <button
            class="btn-secondary-full"
            type="button"
            @click="openEditTarget"
          >
            <Pencil
              :size="14"
              :stroke-width="1.6"
            />
            <span>编辑目标</span>
          </button>
          <button
            class="btn-secondary-full btn-secondary-full--share"
            type="button"
            @click="openCompoundShare"
          >
            <Share2
              :size="14"
              :stroke-width="1.6"
            />
            <span>分享结构式</span>
          </button>
        </div>
      </article>

      <!-- 合成路线 -->
      <section
        class="routes-section"
        aria-label="合成路线"
      >
        <div class="section-header">
          <div class="section-title-group">
            <h2 class="section-title">
              合成路线
            </h2>
            <span class="count-badge">{{ routes.length }}</span>
          </div>
          <button
            class="btn-primary-pill"
            type="button"
            @click="showCreate = true"
          >
            <Plus
              :size="14"
              :stroke-width="2"
            />
            <span>新建路线</span>
          </button>
        </div>

        <div
          v-if="routes.length === 0"
          class="routes-empty"
        >
          <p class="routes-empty__title">
            还没有合成路线
          </p>
          <p class="routes-empty__hint">
            新建路线后可以逐步记录每一步的反应物、条件与实验
          </p>
          <button
            class="btn-primary-pill"
            type="button"
            @click="showCreate = true"
          >
            <Plus
              :size="14"
              :stroke-width="2"
            />
            <span>创建第一条路线</span>
          </button>
        </div>

        <div
          v-else
          class="route-list"
        >
          <div
            v-for="item in routes"
            :key="item.id"
            class="route-item"
          >
            <button
              class="card route-card"
              type="button"
              @click="openRoute(item.id)"
            >
              <span class="route-top">
                <span class="route-title-wrap">
                  <span class="route-title">{{ item.name }}</span>
                  <span class="route-badge">{{ modeLabels[item.creationMode] || item.creationMode }}</span>
                </span>
                <ChevronRight
                  :size="15"
                  :stroke-width="1.6"
                  class="route-chevron"
                />
              </span>
              <span
                v-if="item.description"
                class="route-desc"
              >{{ item.description }}</span>
              <span class="route-meta-line">
                {{ stepCount(item.id) }} 个步骤 · {{ experimentCount(item.id) }} 条实验 · 更新于 {{ formatTime(item.updatedAt) }}
              </span>
            </button>
            <button
              class="route-share-btn"
              type="button"
              :aria-label="`分享路线图片：${item.name}`"
              :title="`分享路线图片：${item.name}`"
              @click="openRouteShare(item)"
            >
              <ImageDown
                :size="15"
                :stroke-width="1.7"
              />
            </button>
          </div>
        </div>
      </section>
    </template>

    <!-- 新建路线 -->
    <NewRouteSheet
      :open="showCreate"
      :project-id="projectId"
      @close="showCreate = false"
      @created="onRouteCreated"
    />

    <!-- 编辑目标弹层（名称 / CAS；结构式在画板中编辑） -->
    <div
      v-if="editing"
      class="sheet-backdrop"
      @click.self="closeEdit"
    >
      <section
        class="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label="编辑目标产物"
      >
        <div class="sheet-handle" />
        <h3 class="sheet-title">
          编辑目标产物
        </h3>
        <form
          class="edit-form"
          @submit.prevent="saveEdit"
        >
          <div class="form-group">
            <label
              class="field-label"
              for="edit-target-name"
            >目标名称</label>
            <input
              id="edit-target-name"
              v-model="editName"
              class="input"
              type="text"
              placeholder="留空则根据结构式自动命名"
              autocomplete="off"
              @input="editNameTouched = true"
            >
          </div>
          <div class="form-group">
            <label
              class="field-label"
              for="edit-target-cas"
            >CAS 号</label>
            <input
              id="edit-target-cas"
              v-model="editCas"
              class="input mono"
              type="text"
              placeholder="例如：103-90-2"
              autocomplete="off"
            >
          </div>
          <div class="form-group">
            <label class="field-label">结构式（从库里搜 / 画 / 拍照）</label>
            <StructurePicker
              :current-smiles="editSmiles"
              :current-name="editName"
              :initial-source="editStructureSource"
              @select="onEditStructurePicked"
            />
            <div
              v-if="editSmiles"
              class="edit-structure-preview"
            >
              <StructurePreview
                :smiles="editSmiles"
                crisp
              />
              <span class="caption">当前结构式 · 顶部「编辑目标」可直接在画板中修改</span>
            </div>
          </div>
          <p
            v-if="editNote"
            class="caption"
          >
            {{ editNote }}
          </p>
          <p
            v-if="editError"
            class="error-text"
          >
            {{ editError }}
          </p>
          <div class="sheet-actions">
            <button
              class="btn-sheet"
              type="button"
              :disabled="saving"
              @click="closeEdit"
            >
              取消
            </button>
            <button
              class="btn-sheet primary"
              type="submit"
              :disabled="saving"
            >
              {{ saving ? '保存中…' : '保存' }}
            </button>
          </div>
        </form>
      </section>
    </div>

    <!-- 删除确认弹层 -->
    <div
      v-if="confirmingDelete && project"
      class="sheet-backdrop"
      @click.self="closeDelete"
    >
      <section
        class="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label="确认删除项目"
      >
        <div class="sheet-handle" />
        <h3 class="sheet-title">
          确认删除项目？
        </h3>
        <p class="sheet-desc">
          删除「{{ project.targetName || project.name }}」后，其下的合成路线、步骤与实验记录将一并从本机移除，且无法恢复。
        </p>
        <div class="sheet-actions">
          <button
            class="btn-sheet"
            type="button"
            :disabled="deleting"
            @click="closeDelete"
          >
            取消
          </button>
          <button
            class="btn-sheet danger"
            type="button"
            :disabled="deleting"
            @click="deleteProject"
          >
            {{ deleting ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </section>
    </div>

    <!-- 分享图片面板 -->
    <ShareImageSheet
      :open="shareOpen"
      :spec="shareSpec"
      @close="closeShare"
    />

    <!-- 全屏结构式画板：编辑目标产物结构 -->
    <Teleport to="body">
      <div
        v-if="drawFullscreen"
        class="structure-fullscreen"
      >
        <header class="structure-fullscreen__bar">
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            @click="closeEditDraw"
          >
            <X :size="16" />
            取消
          </button>
          <div class="editor-bar-title">
            <strong class="t-16 fw-600">编辑目标结构式</strong>
            <span
              v-if="project"
              class="caption editor-bar-sub"
            >{{ project.targetName || project.name }}</span>
          </div>
          <div class="editor-bar-actions">
            <button
              class="btn btn--ghost btn--sm editor-bar-info"
              type="button"
              aria-label="编辑名称与 CAS"
              title="编辑名称与 CAS"
              :disabled="drawBusy"
              @click="editDrawToInfo"
            >
              <Pencil :size="14" />
              <span class="editor-bar-info__text">名称 / CAS</span>
            </button>
            <button
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="drawBusy || saving"
              @click="confirmEditDraw"
            >
              <LoaderCircle
                v-if="drawBusy || saving"
                :size="16"
                class="spin"
              />
              <Check
                v-else
                :size="16"
              />
              {{ drawBusy || saving ? '保存中…' : '完成' }}
            </button>
          </div>
        </header>
        <div class="structure-fullscreen__body">
          <StructureEditor
            v-if="drawMounted"
            ref="editorRef"
            fullscreen
            :initial-smiles="project?.targetSmiles"
          />
        </div>
        <div
          v-if="drawError"
          class="structure-fullscreen__error"
        >
          {{ drawError }}
        </div>
      </div>
    </Teleport>

    <!-- Toast -->
    <div
      class="toast"
      :class="{ show: Boolean(toastText) }"
      role="status"
      aria-live="polite"
    >
      {{ toastText }}
    </div>
  </section>
</template>

<style scoped>
.project-detail {
  position: relative;
  gap: 14px;
  padding-bottom: 8px;
}

.offline-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid rgba(217, 119, 6, 0.25);
  border-radius: 12px;
  background: var(--warning-soft);
  color: var(--warning);
  font-size: 12px;
  font-weight: 500;
}

.offline-banner__close {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

/* ============ 目标产物卡片 ============ */
.target-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 12px;
  border-radius: 18px;
}

.target-chem {
  width: 100%;
  height: 132px;
  border-radius: 12px;
}

.target-chem :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
}

.target-chem :deep(.structure-preview__img) {
  width: 100%;
  height: 100%;
  max-height: 116px;
  object-fit: contain;
}

.target-chem :deep(.structure-preview__fallback) {
  padding: 4px 12px;
}

.title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.title-text {
  min-width: 0;
}

.eyebrow {
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.2;
}

.compound-title {
  margin: 2px 0 0;
  overflow: hidden;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
}

.status-pill--accent {
  background: var(--accent-soft);
  color: var(--accent);
}

.status-pill--success {
  background: var(--success-soft);
  color: var(--success);
}

.status-pill--muted {
  background: var(--surface-subtle);
  color: var(--text-muted);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}

.star-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-tertiary);
  cursor: pointer;
  transition:
    transform 0.14s cubic-bezier(0.34, 1.56, 0.64, 1),
    color 0.15s ease,
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.star-btn:active {
  transform: scale(0.86);
}

.star-btn.active {
  border-color: rgba(245, 158, 11, 0.35);
  background: rgba(245, 158, 11, 0.08);
  color: #f59e0b;
}

/* 紧凑 SMILES 条 */
.smiles-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 5px 5px 10px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface-subtle);
}

.smiles-tag {
  flex-shrink: 0;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
}

.smiles-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inline-copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: var(--surface);
  color: var(--text-muted);
  cursor: pointer;
  transition:
    color 0.15s ease,
    transform 0.1s ease;
}

.inline-copy-btn:hover {
  color: var(--text);
}

.inline-copy-btn:active {
  transform: scale(0.92);
}

.inline-copy-btn.copied {
  color: var(--success);
}

/* 三列指标条 */
.metrics-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr 0.85fr;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-subtle);
}

.metric-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 8px 10px;
}

.metric-cell + .metric-cell {
  border-left: 1px solid var(--border);
}

.metric-label {
  color: var(--text-muted);
  font-size: 10.5px;
  font-weight: 500;
}

.metric-value {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}

.metric-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-copy {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 1px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
}

.mini-copy:hover {
  color: var(--accent);
}

.btn-secondary-full {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 36px;
  border: 1px solid var(--border-strong);
  border-radius: 11px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    transform 0.1s ease;
}

.btn-secondary-full:hover {
  background: var(--surface-subtle);
}

.btn-secondary-full:active {
  transform: scale(0.985);
}

.target-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.btn-secondary-full--share {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent);
}

.btn-secondary-full--share:hover {
  background: var(--accent-soft);
  filter: brightness(0.97);
}

/* ============ 合成路线 ============ */
.routes-section {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}

.section-title-group {
  display: flex;
  align-items: center;
  gap: 7px;
}

.section-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-subtle);
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.btn-primary-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-contrast);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition:
    filter 0.15s ease,
    transform 0.1s ease;
}

.btn-primary-pill:hover {
  filter: brightness(1.06);
}

.btn-primary-pill:active {
  transform: scale(0.95);
}

.route-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.route-item {
  position: relative;
  display: flex;
  min-width: 0;
}

.route-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0;
  width: 100%;
  min-width: 0;
  padding: 13px 52px 13px 14px;
  border-radius: 18px;
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    transform 0.12s ease;
}

.route-share-btn {
  position: absolute;
  top: 50%;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-subtle);
  color: var(--accent);
  cursor: pointer;
  transform: translateY(-50%);
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    border-color 0.14s ease,
    transform 0.1s ease;
}

.route-share-btn:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.route-share-btn:active {
  transform: translateY(-50%) scale(0.92);
}

.route-card:hover {
  border-color: var(--border-strong);
}

.route-card:active {
  transform: scale(0.985);
}

.route-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.route-title-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.route-title {
  overflow: hidden;
  font-size: 14.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.route-badge {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.route-chevron {
  flex-shrink: 0;
  color: var(--text-tertiary);
}

.route-desc {
  display: block;
  margin: 5px 0 0;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.route-meta-line {
  display: block;
  margin-top: 9px;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.route-desc + .route-meta-line {
  margin-top: 9px;
}

.route-desc {
  margin-bottom: 0;
}

.routes-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 32px 20px;
  border: 1px dashed var(--border-strong);
  border-radius: 18px;
  background: var(--surface-subtle);
  text-align: center;
}

.routes-empty__title {
  margin: 0;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
}

.routes-empty__hint {
  margin: 0 0 8px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}

/* ============ 弹层（移动端底部抽屉 / 桌面居中弹窗） ============ */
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

.sheet-panel {
  width: 100%;
  max-width: 520px;
  max-height: 86dvh;
  overflow-y: auto;
  padding: 10px 16px calc(16px + env(safe-area-inset-bottom));
  border: 1px solid var(--border-strong);
  border-bottom: 0;
  border-radius: 22px 22px 0 0;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(28px) saturate(175%);
  -webkit-backdrop-filter: blur(28px) saturate(175%);
  animation: sheet-up 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
}

.sheet-handle {
  width: 34px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 999px;
  background: var(--border-strong);
}

.sheet-title {
  margin: 0 0 12px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.sheet-desc {
  margin: 0 0 4px;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.6;
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.edit-structure-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--chem-bg);
}

.edit-structure-preview :deep(.structure-preview) {
  min-height: 120px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.field-label {
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 500;
}

.input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 11px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 13.5px;
  outline: none;
  transition: border-color 0.15s ease;
}

.input:focus {
  border-color: var(--accent);
}

.sheet-actions {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}

.btn-sheet {
  flex: 1;
  height: 40px;
  border: 1px solid var(--border-strong);
  border-radius: 11px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    transform 0.1s ease,
    opacity 0.14s ease;
}

.btn-sheet:hover:not(:disabled) {
  background: var(--surface-subtle);
}

.btn-sheet:active:not(:disabled) {
  transform: scale(0.985);
}

.btn-sheet:disabled {
  opacity: 0.55;
  cursor: progress;
}

.btn-sheet.primary {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--accent-contrast);
}

.btn-sheet.primary:hover:not(:disabled) {
  background: var(--accent);
  filter: brightness(1.06);
}

.btn-sheet.danger {
  border-color: var(--danger);
  background: var(--danger);
  color: #ffffff;
}

.btn-sheet.danger:hover:not(:disabled) {
  background: var(--danger);
  filter: brightness(1.06);
}

/* ============ 画板顶栏标题 ============ */
.editor-bar-title {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  min-width: 0;
  text-align: center;
}

.editor-bar-sub {
  max-width: 44vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-bar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.editor-bar-info {
  gap: 4px;
}

@media (max-width: 520px) {
  .editor-bar-info {
    padding: 0 8px;
  }

  .editor-bar-info__text {
    display: none;
  }

  .editor-bar-sub {
    display: none;
  }
}

/* ============ Toast ============ */
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--safe-bottom) + 84px);
  z-index: 90;
  max-width: calc(100vw - 32px);
  padding: 8px 15px;
  border-radius: 999px;
  background: var(--text);
  box-shadow: var(--shadow-md);
  color: var(--bg);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transform: translateX(-50%) translateY(12px);
  transition:
    opacity 0.16s ease,
    transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* ============ 宽屏适配 ============ */
@media (min-width: 768px) {
  .project-detail {
    max-width: 720px;
    margin: 0 auto;
    gap: 16px;
  }

  .target-card {
    padding: 16px;
    gap: 12px;
  }

  .target-chem {
    height: 168px;
  }

  .target-chem :deep(.structure-preview__img) {
    max-height: 148px;
  }

  .compound-title {
    font-size: 22px;
  }

  .route-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }

  .sheet-panel {
    max-height: 82dvh;
    padding: 18px;
    border: 1px solid var(--border-strong);
    border-radius: 20px;
  }

  .sheet-handle {
    display: none;
  }

  .toast {
    bottom: 32px;
  }
}

@media (min-width: 1200px) {
  .project-detail {
    display: grid;
    grid-template-columns: minmax(320px, 0.92fr) minmax(0, 1.28fr);
    gap: 20px;
    max-width: 1120px;
    align-items: start;
  }

  .target-card {
    position: sticky;
    top: 0;
    padding: 14px;
  }

  .target-chem {
    height: 180px;
  }

  .routes-section {
    min-width: 0;
  }

  .route-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .routes-empty {
    padding: 48px 24px;
  }
}

@media (max-width: 380px) {
  .compound-title {
    font-size: 18px;
  }

  .metrics-grid {
    grid-template-columns: 1.2fr 1fr 0.8fr;
  }

  .metric-cell {
    padding: 8px;
  }
}
</style>
