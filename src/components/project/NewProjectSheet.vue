<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  Camera,
  Check,
  FileText,
  LoaderCircle,
  PenLine,
  Sparkles,
  X
} from '@lucide/vue';
import StructureEditor from '@/components/mol/StructureEditor.vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { ocrImage, parseStructure } from '@/api/retrosyn';
import { ApiError } from '@/api/http/client';
import { useRetrosynStore } from '@/stores/retrosyn';
import { graphToSmiles, parseMolBlock } from '@/utils/mol';
import type { Project } from '@/local/types';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{
  close: [];
  created: [project: Project, createRoute: boolean];
}>();

const store = useRetrosynStore();

type InputMode = 'smiles' | 'draw' | 'photo' | 'file';

const mode = ref<InputMode>('smiles');
const targetName = ref('');
const targetCas = ref('');
const targetSmiles = ref('');
const projectName = ref('');
const formula = ref('');
const molecularWeight = ref<number | undefined>(undefined);
const createRoute = ref(false);

const parsing = ref(false);
const parseStatus = ref<'idle' | 'ok' | 'offline'>('idle');
const parseError = ref('');
const submitting = ref(false);
const submitError = ref('');

const editorRef = ref<InstanceType<typeof StructureEditor> | null>(null);
const drawError = ref('');
const drawMounted = ref(false);
const drawFullscreen = ref(false);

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
    // 浏览器/设备拒绝横屏锁定则保持当前方向
  }
}

async function exitLandscapeFullscreen(): Promise<void> {
  try {
    const orientation = screen.orientation as unknown as { unlock?: () => void };
    orientation?.unlock?.();
  } catch {
    // 忽略解锁失败
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // 忽略退出全屏失败
  }
}

async function openDrawFullscreen(): Promise<void> {
  mode.value = 'draw';
  drawMounted.value = true;
  drawFullscreen.value = true;
  drawError.value = '';
  await enterLandscapeFullscreen();
}

function selectMode(key: InputMode): void {
  if (key === 'draw') {
    void openDrawFullscreen();
    return;
  }
  mode.value = key;
}

async function closeDrawFullscreen(backToSmiles = false): Promise<void> {
  drawFullscreen.value = false;
  drawMounted.value = false;
  drawError.value = '';
  if (backToSmiles) mode.value = 'smiles';
  await exitLandscapeFullscreen();
}

const cameraInput = ref<HTMLInputElement | null>(null);
const photoPreview = ref('');
const ocrBusy = ref(false);
const ocrError = ref('');
const ocrText = ref('');

const fileInput = ref<HTMLInputElement | null>(null);
const fileBusy = ref(false);
const fileError = ref('');

const modes: Array<{ key: InputMode; label: string; icon: typeof Sparkles }> = [
  { key: 'smiles', label: 'SMILES', icon: Sparkles },
  { key: 'draw', label: '画结构式', icon: PenLine },
  { key: 'photo', label: '拍照识别', icon: Camera },
  { key: 'file', label: '文件', icon: FileText }
];

function resetForm(): void {
  mode.value = 'smiles';
  targetName.value = '';
  targetCas.value = '';
  targetSmiles.value = '';
  projectName.value = '';
  formula.value = '';
  molecularWeight.value = undefined;
  createRoute.value = false;
  parsingerrorReset();
  parseError.value = '';
  submitError.value = '';
  drawError.value = '';
  drawMounted.value = false;
  if (drawFullscreen.value) {
    drawFullscreen.value = false;
    void exitLandscapeFullscreen();
  }
  photoPreview.value = '';
  ocrError.value = '';
  ocrText.value = '';
  fileError.value = '';
}

function parsingerrorReset(): void {
  parseStatus.value = 'idle';
}

watch(
  () => props.open,
  open => {
    if (!open) resetForm();
  }
);

watch(mode, value => {
  if (value === 'draw') drawMounted.value = true;
});

function isClientError(err: unknown): boolean {
  return err instanceof ApiError && err.code >= 400 && err.code < 500;
}

async function parseAndPreview(rawInput?: string): Promise<boolean> {
  const raw = (rawInput ?? targetSmiles.value).trim();
  parseError.value = '';
  if (!raw) {
    parseError.value = '请先输入 SMILES、画结构式或选择文件';
    return false;
  }
  parsing.value = true;
  try {
    const res = await parseStructure(raw);
    if (!res.ok) throw new Error(res.error || '结构无法解析');
    targetSmiles.value = res.canonical_smiles || res.smiles || raw;
    formula.value = res.formula || '';
    molecularWeight.value = res.molecular_weight;
    parseStatus.value = 'ok';
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : '结构解析失败';
    // 离线/未登录时保留本地 SMILES；服务端明确判定非法（4xx）时不放行
    if (!isClientError(err) || (err instanceof ApiError && (err.code === 401 || err.code === 403))) {
      targetSmiles.value = raw;
      parseStatus.value = 'offline';
      parseError.value = `${message}；已保留本地 SMILES，联网后可重新规范化`;
      return true;
    }
    parseStatus.value = 'idle';
    parseError.value = message;
    return false;
  } finally {
    parsing.value = false;
  }
}

async function confirmDraw(): Promise<void> {
  drawError.value = '';
  const editor = editorRef.value;
  if (!editor) {
    drawError.value = '画板尚未加载完成';
    return;
  }
  try {
    const smiles = (await editor.getSmiles()).trim();
    if (!smiles) {
      drawError.value = '画布为空，请先绘制结构后再确认';
      return;
    }
    targetSmiles.value = smiles;
    const ok = await parseAndPreview(smiles);
    if (!ok) return;
    await closeDrawFullscreen(false);
  } catch (err) {
    drawError.value = err instanceof Error ? err.message : '读取结构失败';
  }
}

function triggerCamera(): void {
  cameraInput.value?.click();
}

async function onCameraFile(event: Event): Promise<void> {
  ocrError.value = '';
  ocrText.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  photoPreview.value = URL.createObjectURL(file);
  ocrBusy.value = true;
  try {
    const result = await ocrImage(file);
    if (!result.ok) throw new Error(result.error || 'OCR 识别失败');
    ocrText.value = result.text || '';
    const casMatch = ocrText.value.match(/\b\d{2,7}-\d{2}-\d\b/);
    if (casMatch && !targetCas.value) targetCas.value = casMatch[0];
  } catch (err) {
    ocrError.value = err instanceof Error ? err.message : '识别失败（需登录并连接服务器）';
  } finally {
    ocrBusy.value = false;
    if (cameraInput.value) cameraInput.value.value = '';
  }
}

function applyOcrToName(): void {
  if (!ocrText.value.trim()) return;
  if (!targetName.value.trim()) {
    const firstLine = ocrText.value
      .split(/\r?\n/)
      .map(line => line.trim())
      .find(Boolean);
    targetName.value = firstLine || ocrText.value.trim().slice(0, 80);
  }
}

function triggerFile(): void {
  fileInput.value?.click();
}

async function onFileChosen(event: Event): Promise<void> {
  fileError.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  fileBusy.value = true;
  try {
    const text = await file.text();
    if (!text.trim()) throw new Error('文件为空');
    let candidate = text.trim();
    if (text.includes('V2000') || text.includes('M  END')) {
      const graph = parseMolBlock(text);
      if (graph) candidate = graphToSmiles(graph);
    }
    if (!candidate) throw new Error('无法从文件读取结构');
    const ok = await parseAndPreview(candidate);
    if (!ok) throw new Error(parseError.value || '结构解析失败');
  } catch (err) {
    fileError.value = err instanceof Error ? err.message : '读取文件失败';
  } finally {
    fileBusy.value = false;
    if (fileInput.value) fileInput.value.value = '';
  }
}

async function createProject(): Promise<void> {
  submitError.value = '';
  if (!targetSmiles.value.trim()) {
    submitError.value = '请先提供目标产物结构（SMILES / 画结构式 / 拍照识别 / 文件）';
    return;
  }
  submitting.value = true;
  try {
    let smiles = targetSmiles.value.trim();
    if (parseStatus.value === 'idle') {
      const ok = await parseAndPreview(smiles);
      if (!ok) {
        submitError.value = parseError.value || '结构无法解析';
        return;
      }
      smiles = targetSmiles.value.trim();
    }
    const project = await store.createProject({
      name: projectName.value.trim() || targetName.value.trim() || smiles,
      targetSmiles: smiles,
      targetName: targetName.value,
      targetCas: targetCas.value,
      formula: formula.value || undefined,
      molecularWeight: molecularWeight.value,
      source: mode.value
    });
    const withRoute = createRoute.value;
    resetForm();
    emit('created', project, withRoute);
    emit('close');
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : '创建失败';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div
    v-if="open"
    class="sheet-backdrop"
    @click.self="emit('close')"
  >
    <section
      class="sheet glass-card"
      role="dialog"
      aria-modal="true"
      aria-label="新建项目"
    >
      <header class="row row--between">
        <div>
          <h2 class="sheet-title">
            新建项目
          </h2>
          <div class="caption">
            一个项目对应一个目标产物；数据保存在本机
          </div>
        </div>
        <button
          class="btn btn--ghost btn--sm"
          type="button"
          aria-label="关闭"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </header>

      <div class="stack sheet__body">
        <div class="field">
          <label>目标产物来源</label>
          <div class="tabs">
            <button
              v-for="item in modes"
              :key="item.key"
              class="tabs__item row"
              :class="{ 'is-active': mode === item.key }"
              type="button"
              @click="selectMode(item.key)"
            >
              <component
                :is="item.icon"
                :size="14"
              />
              {{ item.label }}
            </button>
          </div>
        </div>

        <div
          v-if="mode === 'smiles'"
          class="stack"
        >
          <div class="field">
            <label>SMILES</label>
            <input
              v-model="targetSmiles"
              class="input mono"
              placeholder="例如：CC(=O)Oc1ccccc1C(=O)O"
            >
          </div>
          <div class="row row--wrap">
            <button
              class="btn"
              type="button"
              :disabled="parsing"
              @click="parseAndPreview()"
            >
              <LoaderCircle
                v-if="parsing"
                :size="14"
                class="spin"
              />
              解析并预览
            </button>
          </div>
        </div>

        <div
          v-if="mode === 'draw'"
          class="stack"
        >
          <div class="draw-entry">
            <PenLine
              :size="20"
              class="muted"
            />
            <div
              class="stack-sm"
              style="gap: 2px; flex: 1"
            >
              <strong class="t-14 fw-600">全屏结构式画板</strong>
              <span class="t-12 muted">进入后自动尝试全屏与横屏，使用 Ketcher 编辑</span>
            </div>
            <button
              class="btn btn--primary btn--sm"
              type="button"
              @click="openDrawFullscreen"
            >
              打开
            </button>
          </div>
          <span
            v-if="drawError"
            class="error-text"
          >{{ drawError }}</span>
        </div>

        <div
          v-if="mode === 'photo'"
          class="stack"
        >
          <div class="row row--wrap">
            <button
              class="btn btn--primary"
              type="button"
              :disabled="ocrBusy"
              @click="triggerCamera"
            >
              <Camera :size="16" />
              {{ ocrBusy ? '识别中…' : '拍照 / 选择图片' }}
            </button>
            <input
              ref="cameraInput"
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              @change="onCameraFile"
            >
          </div>
          <img
            v-if="photoPreview"
            :src="photoPreview"
            alt="待识别图片"
            class="sheet__photo"
          >
          <div
            v-if="ocrError"
            class="error-text"
          >
            {{ ocrError }}
          </div>
          <template v-if="ocrText">
            <div class="field">
              <label>识别文本（可复制到下方名称/CAS/结构）</label>
              <pre class="sheet__ocr">{{ ocrText }}</pre>
            </div>
            <div class="row row--wrap">
              <button
                class="btn btn--sm"
                type="button"
                @click="applyOcrToName"
              >
                填入目标名称
              </button>
            </div>
          </template>
          <div class="caption">
            OCR 只识别瓶子标签文字；结构式图片识别后续补充。
          </div>
        </div>

        <div
          v-if="mode === 'file'"
          class="stack"
        >
          <div class="row row--wrap">
            <button
              class="btn"
              type="button"
              :disabled="fileBusy"
              @click="triggerFile"
            >
              <FileText :size="16" />
              {{ fileBusy ? '读取中…' : '选择 MOL / SMILES 文件' }}
            </button>
            <input
              ref="fileInput"
              type="file"
              accept=".mol,.sdf,.smi,.txt,.cdxml"
              hidden
              @change="onFileChosen"
            >
          </div>
          <div
            v-if="fileError"
            class="error-text"
          >
            {{ fileError }}
          </div>
          <div class="caption">
            支持 MOL V2000 与纯 SMILES 文本；SDF/CDXML 需联网解析。
          </div>
        </div>

        <div class="row row--wrap">
          <div
            class="field"
            style="flex: 1; min-width: 180px"
          >
            <label>目标名称（可选）</label>
            <input
              v-model="targetName"
              class="input"
              placeholder="例如：阿司匹林"
            >
          </div>
          <div
            class="field"
            style="flex: 1; min-width: 140px"
          >
            <label>CAS（可选）</label>
            <input
              v-model="targetCas"
              class="input"
              placeholder="50-78-2"
            >
          </div>
        </div>

        <div
          v-if="targetSmiles || parsing"
          class="glass-card stack"
          style="gap: 10px"
        >
          <div class="row row--between row--wrap">
            <strong>解析预览</strong>
            <span
              v-if="parseStatus === 'ok'"
              class="chip chip--primary"
            >已解析</span>
            <span
              v-else-if="parseStatus === 'offline'"
              class="chip"
            >本地 SMILES（未联网规范化）</span>
          </div>
          <StructurePreview :smiles="targetSmiles" />
          <div class="mono muted">
            {{ targetSmiles }}
          </div>
          <div class="row row--wrap">
            <span
              v-if="formula"
              class="chip"
            >分子式 {{ formula }}</span>
            <span
              v-if="molecularWeight"
              class="chip"
            >MW {{ molecularWeight }}</span>
          </div>
          <div
            v-if="parseError"
            class="caption"
          >
            {{ parseError }}
          </div>
        </div>

        <div class="field">
          <label>项目名称（可选）</label>
          <input
            v-model="projectName"
            class="input"
            placeholder="默认使用目标名称或 SMILES"
          >
        </div>

        <label
          class="row caption"
          style="gap: 6px"
        >
          <input
            v-model="createRoute"
            type="checkbox"
          >
          创建后立即新建路线
        </label>

        <div
          v-if="submitError"
          class="error-text"
        >
          {{ submitError }}
        </div>
      </div>

      <footer class="row row--between sheet__footer">
        <button
          class="btn btn--ghost"
          type="button"
          @click="emit('close')"
        >
          取消
        </button>
        <button
          class="btn btn--primary"
          type="button"
          :disabled="submitting || parsing"
          @click="createProject"
        >
          {{ submitting ? '创建中…' : '创建项目' }}
        </button>
      </footer>
    </section>

    <Teleport to="body">
      <div
        v-if="drawFullscreen"
        class="structure-fullscreen"
      >
        <header class="structure-fullscreen__bar">
          <button
            class="btn btn--ghost btn--sm"
            type="button"
            @click="closeDrawFullscreen(true)"
          >
            <X :size="16" />
            取消
          </button>
          <strong class="t-16 fw-600">画结构式</strong>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            :disabled="parsing"
            @click="confirmDraw"
          >
            <Check :size="16" />
            {{ parsing ? '解析中…' : '完成' }}
          </button>
        </header>
        <div class="structure-fullscreen__body">
          <StructureEditor
            v-if="drawMounted"
            ref="editorRef"
            fullscreen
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
.draw-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
}

.structure-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 220;
  display: flex;
  flex-direction: column;
  background: var(--surface);
}

.structure-fullscreen__bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(env(safe-area-inset-top, 0px) + 8px) 16px 8px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.structure-fullscreen__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 8px;
}

.structure-fullscreen__error {
  flex-shrink: 0;
  padding: 8px 16px calc(env(safe-area-inset-bottom, 0px) + 8px);
  color: var(--danger);
  font-size: 12px;
}

@media (orientation: landscape) and (max-height: 560px) {
  .structure-fullscreen__bar {
    padding: 4px 16px;
  }

  .structure-fullscreen__body {
    padding: 4px;
  }
}

.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.35);
  padding: 0;
}

.sheet {
  width: 100%;
  max-width: 680px;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-radius: 20px 20px 0 0;
  background: var(--rs-surface-solid);
  overflow: hidden;
}

.sheet-title {
  margin: 0;
  font-size: var(--rs-font-heading);
}

.sheet__body {
  overflow-y: auto;
  padding-right: 2px;
}

.sheet__footer {
  padding-top: 8px;
  border-top: 1px solid var(--rs-border);
}

.sheet__photo {
  max-width: 100%;
  max-height: 220px;
  border-radius: var(--rs-radius-sm);
  object-fit: contain;
  background: #0000000a;
}

.sheet__ocr {
  margin: 0;
  padding: 10px;
  max-height: 140px;
  overflow: auto;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
  white-space: pre-wrap;
  font-family: inherit;
  font-size: var(--rs-font-body);
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (min-width: 640px) {
  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }

  .sheet {
    border-radius: var(--rs-radius);
    max-height: 88dvh;
    padding: 20px;
  }
}
</style>
