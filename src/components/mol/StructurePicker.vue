<script setup lang="ts">
/**
 * 结构式选择器：从库里搜 / 画结构式 / 拍照识别。
 * 用于编辑类表单，避免用户手动输入 SMILES；只有新建项目表单保留 SMILES 输入。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  Camera,
  Check,
  ChevronRight,
  LibraryBig,
  LoaderCircle,
  PenLine,
  Search,
  X
} from '@lucide/vue';
import StructureEditor from '@/components/mol/StructureEditor.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { ocrImage, parseStructure } from '@/api/retrosyn';
import { ApiError } from '@/api/http/client';
import { useRetrosynStore } from '@/stores/retrosyn';
import { COMMON_REAGENTS, type CommonReagent } from '@/local/reagents';
import { localMolecularInfo, normalizeSmilesKey } from '@/utils/chemName';
import type { StructurePick } from '@/utils/structurePick';
import type { Reagent } from '@/local/types';

const props = defineProps<{
  /** 当前结构：用于画板预载与高亮已选条目 */
  currentSmiles?: string;
  currentName?: string;
  initialSource?: 'library' | 'draw' | 'photo';
}>();

const emit = defineEmits<{
  select: [pick: StructurePick];
  /** 拍照 OCR 识别到标签文字（家长可用来填入名称/CAS） */
  ocr: [payload: { text: string; cas: string; name: string }];
}>();

const store = useRetrosynStore();

type Source = 'library' | 'draw' | 'photo';
const source = ref<Source>(props.initialSource || 'library');
const keyword = ref('');

interface PickerRow {
  key: string;
  name: string;
  smiles: string;
  cas?: string;
  mw?: number;
  density?: number;
  purity?: number;
  unit?: 'mg' | 'g' | 'mL';
  role?: string;
  note?: string;
  location?: string;
  builtin: boolean;
}

function builtinRole(item: CommonReagent): string {
  if (item.kind === 'solvent') return '溶剂';
  if (item.kind === 'base') return '碱';
  if (item.kind === 'acid') return '酸';
  return '试剂';
}

const mineRows = computed<PickerRow[]>(() =>
  [...store.reagents]
    .filter(item => Boolean(item.smiles && item.smiles.trim()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((item: Reagent) => ({
      key: `mine:${item.id}`,
      name: item.name,
      smiles: (item.smiles || '').trim(),
      cas: item.cas,
      mw: item.mw,
      density: item.density,
      purity: item.purity,
      unit: item.unit,
      role: item.role,
      note: item.note,
      location: item.location,
      builtin: false
    }))
);

const mineNames = computed(() => new Set(store.reagents.map(item => item.name.trim().toLowerCase())));

const builtinRows = computed<PickerRow[]>(() =>
  COMMON_REAGENTS.filter(item => !mineNames.value.has(item.name.trim().toLowerCase())).map(item => ({
    key: `builtin:${item.name}`,
    name: item.name,
    smiles: item.smiles,
    cas: item.cas,
    mw: item.mw,
    density: item.density,
    purity: item.purity,
    unit: item.kind === 'solvent' ? 'mL' : 'mg',
    role: builtinRole(item),
    builtin: true
  }))
);

const allRows = computed<PickerRow[]>(() => [...mineRows.value, ...builtinRows.value]);

const filteredRows = computed<PickerRow[]>(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return allRows.value;
  return allRows.value.filter(row =>
    [row.name, row.cas || '', row.role || ''].some(value => value.toLowerCase().includes(q))
  );
});

function isCurrent(row: PickerRow): boolean {
  const current = (props.currentSmiles || '').trim();
  if (!current) return false;
  return normalizeSmilesKey(current) === normalizeSmilesKey(row.smiles);
}

function selectRow(row: PickerRow, via: 'library' | 'photo'): void {
  const info = localMolecularInfo(row.smiles);
  emit('select', {
    smiles: row.smiles,
    name: row.name,
    cas: row.cas,
    mw: row.mw,
    density: row.density,
    purity: row.purity,
    unit: row.unit,
    role: row.role,
    note: row.note,
    location: row.location,
    formula: info?.formula,
    molecularWeight: row.mw ?? info?.molecularWeight,
    source: via,
    builtin: row.builtin
  });
}

/* ---------------- 画结构式（全屏画板） ---------------- */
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

async function openDraw(): Promise<void> {
  drawError.value = '';
  drawMounted.value = true;
  drawFullscreen.value = true;
  await enterLandscapeFullscreen();
}

function closeDraw(): void {
  drawFullscreen.value = false;
  drawMounted.value = false;
  drawError.value = '';
  void exitLandscapeFullscreen();
}

function isClientError(err: unknown): boolean {
  return err instanceof ApiError && err.code >= 400 && err.code < 500;
}

async function confirmDraw(): Promise<void> {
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
    let finalSmiles = drawn;
    let formula: string | undefined;
    let molecularWeight: number | undefined;
    let offline = false;
    try {
      const res = await parseStructure(drawn);
      if (res.ok) {
        finalSmiles = res.canonical_smiles || res.smiles || drawn;
        formula = res.formula || undefined;
        molecularWeight = res.molecular_weight;
      } else {
        drawError.value = res.error || '结构无法解析';
        return;
      }
    } catch (err) {
      if (isClientError(err) && !(err instanceof ApiError && (err.code === 401 || err.code === 403))) {
        drawError.value = err instanceof Error ? err.message : '结构无法解析';
        return;
      }
      offline = true;
    }
    if (!formula || molecularWeight === undefined) {
      const local = localMolecularInfo(finalSmiles);
      if (!formula) formula = local?.formula;
      if (molecularWeight === undefined) molecularWeight = local?.molecularWeight;
    }
    emit('select', { smiles: finalSmiles, source: 'draw', formula, molecularWeight, offline });
    closeDraw();
  } catch (err) {
    drawError.value = err instanceof Error ? err.message : '读取结构失败';
  } finally {
    drawBusy.value = false;
  }
}

/* ---------------- 拍照识别（OCR 标签 → 匹配库中结构） ---------------- */
const cameraInput = ref<HTMLInputElement | null>(null);
const photoPreview = ref('');
const photoBusy = ref(false);
const photoError = ref('');
const photoText = ref('');
const photoCas = ref('');

const photoCandidates = computed<PickerRow[]>(() => {
  const text = photoText.value;
  if (!text.trim()) return [];
  const compact = text.replace(/\s+/g, '').toLowerCase();
  const cas = photoCas.value.toLowerCase();
  return allRows.value
    .filter(row => {
      if (cas && row.cas && row.cas.toLowerCase() === cas) return true;
      if (row.cas && compact.includes(row.cas.toLowerCase())) return true;
      const name = row.name.replace(/\s+/g, '').toLowerCase();
      return name.length >= 2 && compact.includes(name);
    })
    .slice(0, 6);
});

function pickPhoto(): void {
  cameraInput.value?.click();
}

async function onPhotoChosen(event: Event): Promise<void> {
  photoError.value = '';
  photoText.value = '';
  photoCas.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  photoPreview.value = URL.createObjectURL(file);
  photoBusy.value = true;
  try {
    const result = await ocrImage(file);
    if (!result.ok) throw new Error(result.error || 'OCR 识别失败');
    const text = result.text || '';
    photoText.value = text;
    if (!text.trim()) {
      photoError.value = '未识别到文字，可改用「从库里搜」或直接画结构式';
      return;
    }
    const casMatch = text.match(/\b\d{2,7}-\d{2}-\d\b/);
    photoCas.value = casMatch ? casMatch[0] : '';
    const firstLine =
      text
        .split(/\r?\n/)
        .map(line => line.trim())
        .find(Boolean) || '';
    emit('ocr', { text, cas: photoCas.value, name: firstLine.slice(0, 60) });
  } catch (err) {
    photoError.value = err instanceof Error ? err.message : '识别失败（需登录并连接服务器）';
  } finally {
    photoBusy.value = false;
    if (cameraInput.value) cameraInput.value.value = '';
  }
}

/* ---------------- 快捷键 / 清理 ---------------- */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !drawFullscreen.value) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  closeDraw();
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown, true);
  void store.init();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown, true);
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  if (drawFullscreen.value) closeDraw();
});
</script>

<template>
  <div class="picker">
    <div class="tabs-bar picker__tabs">
      <button
        class="tab-btn row"
        :class="{ 'is-active': source === 'library' }"
        type="button"
        data-picker-tab="library"
        @click="source = 'library'"
      >
        <LibraryBig :size="14" />
        从库里搜
      </button>
      <button
        class="tab-btn row"
        :class="{ 'is-active': source === 'draw' }"
        type="button"
        data-picker-tab="draw"
        @click="source = 'draw'"
      >
        <PenLine :size="14" />
        画结构式
      </button>
      <button
        class="tab-btn row"
        :class="{ 'is-active': source === 'photo' }"
        type="button"
        data-picker-tab="photo"
        @click="source = 'photo'"
      >
        <Camera :size="14" />
        拍照识别
      </button>
    </div>

    <!-- 从库里搜 -->
    <div
      v-if="source === 'library'"
      class="picker__pane"
    >
      <div class="search-box picker__search">
        <Search
          :size="16"
          class="muted"
        />
        <input
          v-model="keyword"
          class="search-box__input"
          type="search"
          placeholder="搜索物料库 / 内置试剂的名称或 CAS"
          data-picker-search
        >
        <button
          v-if="keyword"
          class="picker__clear"
          type="button"
          aria-label="清空搜索"
          @click="keyword = ''"
        >
          <X :size="15" />
        </button>
      </div>
      <div
        v-if="filteredRows.length === 0"
        class="picker__empty"
      >
        没有匹配的化合物，可试试「画结构式」或「拍照识别」
      </div>
      <div
        v-else
        class="picker__list"
      >
        <div
          v-for="row in filteredRows"
          :key="row.key"
          class="picker__row"
          :class="{ 'is-current': isCurrent(row) }"
        >
          <div class="picker__thumb">
            <StructurePreview
              :smiles="row.smiles"
              crisp
            />
          </div>
          <div class="picker__text">
            <strong>{{ row.name }}</strong>
            <span class="caption">
              {{ [row.cas, row.mw ? `MW ${row.mw}` : '', row.builtin ? '内置试剂' : '我的物料库'].filter(Boolean).join(' · ') }}
            </span>
          </div>
          <button
            class="btn btn--sm"
            :class="{ 'btn--primary': isCurrent(row) }"
            type="button"
            @click="selectRow(row, 'library')"
          >
            {{ isCurrent(row) ? '当前' : '选用' }}
          </button>
        </div>
      </div>
      <span class="caption picker__hint">
        共 {{ filteredRows.length }} 条 · 涵盖我的物料库与内置试剂
      </span>
    </div>

    <!-- 画结构式 -->
    <div
      v-else-if="source === 'draw'"
      class="picker__pane"
    >
      <button
        class="draw-card"
        type="button"
        @click="openDraw"
      >
        <span class="draw-card__icon">
          <PenLine
            :size="18"
            :stroke-width="1.7"
          />
        </span>
        <span class="draw-card__text">
          <strong>打开结构式画板</strong>
          <span class="caption">全屏手绘 / 修改结构式，完成后自动生成名称与分子式</span>
        </span>
        <ChevronRight
          :size="16"
          :stroke-width="1.7"
          class="draw-card__arrow"
        />
      </button>
      <span class="caption">支持全屏与横屏，适合手机手绘；完成后自动解析结构。</span>
    </div>

    <!-- 拍照识别 -->
    <div
      v-else
      class="picker__pane"
    >
      <div class="row row--wrap">
        <button
          class="btn btn--primary btn--sm"
          type="button"
          :disabled="photoBusy"
          @click="pickPhoto"
        >
          <LoaderCircle
            v-if="photoBusy"
            :size="14"
            class="spin"
          />
          <Camera
            v-else
            :size="14"
          />
          {{ photoBusy ? '识别中…' : '拍照 / 选择图片' }}
        </button>
        <input
          ref="cameraInput"
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          @change="onPhotoChosen"
        >
      </div>
      <img
        v-if="photoPreview"
        :src="photoPreview"
        alt="待识别照片"
        class="picker__photo"
      >
      <div
        v-if="photoError"
        class="error-text"
      >
        {{ photoError }}
      </div>
      <template v-if="photoText">
        <div class="picker__ocr">
          <span class="caption">识别文本</span>
          <pre class="picker__ocr-text">{{ photoText }}</pre>
          <span
            v-if="photoCas"
            class="chip chip--primary"
          >CAS {{ photoCas }}</span>
        </div>
        <template v-if="photoCandidates.length > 0">
          <span class="caption">在物料库 / 内置试剂中匹配到：</span>
          <div class="picker__list">
            <div
              v-for="row in photoCandidates"
              :key="row.key"
              class="picker__row"
            >
              <div class="picker__thumb">
                <StructurePreview
                  :smiles="row.smiles"
                  crisp
                />
              </div>
              <div class="picker__text">
                <strong>{{ row.name }}</strong>
                <span class="caption">
                  {{ [row.cas, row.builtin ? '内置试剂' : '我的物料库'].filter(Boolean).join(' · ') }}
                </span>
              </div>
              <button
                class="btn btn--sm btn--primary"
                type="button"
                @click="selectRow(row, 'photo')"
              >
                选用
              </button>
            </div>
          </div>
        </template>
        <template v-else>
          <span class="caption">未在物料库 / 内置试剂中匹配到该化合物的结构。</span>
          <div class="row row--wrap">
            <button
              class="btn btn--sm"
              type="button"
              @click="source = 'library'"
            >
              去物料库搜索
            </button>
            <button
              class="btn btn--sm btn--primary"
              type="button"
              @click="openDraw"
            >
              改用手绘结构
            </button>
          </div>
        </template>
      </template>
      <span
        v-if="!photoText && !photoError && !photoBusy"
        class="caption"
      >
        拍试剂瓶标签或包装文字，自动匹配物料库 / 内置试剂中的结构；需登录并联网。
      </span>
    </div>

    <Teleport to="body">
      <div
        v-if="drawFullscreen"
        class="structure-fullscreen"
      >
        <header class="structure-fullscreen__bar">
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            @click="closeDraw"
          >
            <X :size="16" />
            取消
          </button>
          <strong class="t-16 fw-600">画结构式</strong>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            :disabled="drawBusy"
            @click="confirmDraw"
          >
            <LoaderCircle
              v-if="drawBusy"
              :size="16"
              class="spin"
            />
            <Check
              v-else
              :size="16"
            />
            {{ drawBusy ? '解析中…' : '完成' }}
          </button>
        </header>
        <div class="structure-fullscreen__body">
          <StructureEditor
            v-if="drawMounted"
            ref="editorRef"
            fullscreen
            :initial-smiles="props.currentSmiles"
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
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.picker__tabs {
  width: 100%;
}

.picker__pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.picker__search {
  box-shadow: none;
}

.picker__clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
}

.picker__clear:hover {
  background: var(--surface-subtle);
  color: var(--text);
}

.picker__empty {
  padding: 18px 12px;
  border: 1px dashed var(--border-strong);
  border-radius: 12px;
  color: var(--text-muted);
  font-size: 12.5px;
  text-align: center;
}

.picker__list {
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  max-height: 258px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}

.picker__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
}

.picker__row:last-child {
  border-bottom: 0;
}

.picker__row.is-current {
  background: var(--accent-soft);
}

.picker__thumb {
  width: 60px;
  height: 44px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--chem-bg);
}

.picker__thumb :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.picker__thumb :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.picker__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.picker__text strong {
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker__text .caption {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker__hint {
  line-height: 1.5;
}

.draw-card {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--surface-subtle);
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.14s ease,
    background-color 0.14s ease,
    transform 0.1s ease;
}

.draw-card:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.draw-card:active {
  transform: scale(0.985);
}

.draw-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
}

.draw-card__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.draw-card__text strong {
  font-size: 13.5px;
  font-weight: 600;
}

.draw-card__arrow {
  flex-shrink: 0;
  color: var(--text-tertiary);
}

.picker__photo {
  display: block;
  width: 100%;
  max-height: 160px;
  border: 1px solid var(--border);
  border-radius: 12px;
  object-fit: contain;
  background: var(--surface-subtle);
}

.picker__ocr {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface-subtle);
}

.picker__ocr-text {
  margin: 0;
  max-height: 96px;
  overflow-y: auto;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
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
