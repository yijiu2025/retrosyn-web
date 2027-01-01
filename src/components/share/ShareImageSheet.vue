<script setup lang="ts">
/**
 * 图片分享面板：把结构式卡片 / 合成路线卡片渲染为 PNG，
 * 支持保存到相册（下载 PNG）、系统分享（带文件）与复制图片。
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import {
  Check,
  Copy,
  ImageDown,
  LoaderCircle,
  Share2,
  X
} from '@lucide/vue';
import {
  canvasToBlob,
  copyImageToClipboard,
  downloadShareImage,
  renderShareCanvas,
  shareImageFilename,
  systemShareImage,
  type ShareSpec
} from '@/utils/shareImage';
import { generateCompoundName } from '@/utils/chemName';

const props = defineProps<{
  open: boolean;
  spec: ShareSpec | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

const loading = ref(false);
const rendering = ref(false);
const error = ref('');
const previewUrl = ref('');
const fileName = ref('');
const imageWidth = ref(0);
const imageHeight = ref(0);
const blob = ref<Blob | null>(null);
const toast = ref('');
const flash = ref<'' | 'copy' | 'save' | 'share'>('');

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let flashTimer: ReturnType<typeof setTimeout> | undefined;
let renderToken = 0;

/** 规格签名：避免父组件每次渲染生成新对象导致重复渲染 */
const specKey = computed(() => {
  if (!props.spec) return '';
  if (props.spec.kind === 'compound') {
    const c = props.spec.compound;
    return JSON.stringify(['compound', c.name, c.smiles, c.cas || '', c.formula || '', c.molecularWeight ?? '', c.note || '']);
  }
  const r = props.spec.route;
  return JSON.stringify([
    'route',
    r.routeName,
    r.description || '',
    r.targetName || '',
    r.targetSmiles || '',
    r.targetCas || '',
    r.projectName || '',
    r.steps.map(step => [step.index, step.name, step.smiles || '', step.reactants || []])
  ]);
});

const title = computed(() => {
  if (!props.spec) return '分享图片';
  if (props.spec.kind === 'compound') return '分享化合物结构式';
  return '分享合成路线';
});

const subtitle = computed(() => {
  if (!props.spec) return '';
  if (props.spec.kind === 'compound') {
    const c = props.spec.compound;
    return generateCompoundName(c.smiles, c.name || '化合物');
  }
  return `${props.spec.route.steps.length} 个步骤 · 图片包含目标产物与每步结构式`;
});

const canSystemShare = computed(() => {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  try {
    if (typeof navigator.canShare === 'function') {
      const probe = new File([new Blob(['x'])], 'probe.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    }
    return true;
  } catch {
    return false;
  }
});

function showToast(text: string): void {
  toast.value = text;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = '';
  }, 2200);
}

function markFlash(kind: 'copy' | 'save' | 'share'): void {
  flash.value = kind;
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    flash.value = '';
  }, 1800);
}

function releasePreview(): void {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = '';
  }
}

function resetState(): void {
  releasePreview();
  loading.value = false;
  rendering.value = false;
  error.value = '';
  fileName.value = '';
  imageWidth.value = 0;
  imageHeight.value = 0;
  blob.value = null;
  toast.value = '';
  flash.value = '';
}

async function build(): Promise<void> {
  if (!props.spec) return;
  const token = ++renderToken;
  resetState();
  loading.value = true;
  try {
    const canvas = await renderShareCanvas(props.spec);
    const nextBlob = await canvasToBlob(canvas);
    if (token !== renderToken) return;
    releasePreview();
    blob.value = nextBlob;
    previewUrl.value = URL.createObjectURL(nextBlob);
    fileName.value = shareImageFilename(props.spec);
    imageWidth.value = canvas.width;
    imageHeight.value = canvas.height;
  } catch (err) {
    if (token !== renderToken) return;
    error.value = err instanceof Error ? err.message : '生成分享图片失败';
  } finally {
    if (token === renderToken) loading.value = false;
  }
}

watch(
  () => [props.open, specKey.value] as const,
  () => {
    if (props.open && props.spec) {
      void build();
      return;
    }
    renderToken += 1;
    resetState();
  },
  { immediate: true }
);

function close(): void {
  if (rendering.value) return;
  emit('close');
}

async function onSave(): Promise<void> {
  if (!blob.value) return;
  rendering.value = true;
  try {
    downloadShareImage(blob.value, fileName.value);
    markFlash('save');
    showToast('图片已保存，可在相册 / 下载中查看');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败';
  } finally {
    rendering.value = false;
  }
}

async function onSystemShare(): Promise<void> {
  if (!blob.value) return;
  rendering.value = true;
  try {
    const titleText = props.spec?.kind === 'compound'
      ? `RetroSyn 化合物：${props.spec.compound.name}`
      : `RetroSyn 合成路线：${props.spec?.route.routeName || ''}`;
    const result = await systemShareImage(blob.value, fileName.value, titleText, subtitle.value);
    if (result === 'shared') {
      markFlash('share');
      showToast('已调起系统分享');
    } else if (result === 'unsupported') {
      showToast('当前环境不支持系统分享，可长按图片保存或点击保存图片');
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '系统分享失败';
  } finally {
    rendering.value = false;
  }
}

async function onCopy(): Promise<void> {
  if (!blob.value) return;
  rendering.value = true;
  try {
    const ok = await copyImageToClipboard(blob.value);
    if (ok) {
      markFlash('copy');
      showToast('图片已复制到剪贴板');
    } else {
      showToast('当前浏览器不支持复制图片，请使用保存图片');
    }
  } finally {
    rendering.value = false;
  }
}

function onBackdrop(event: MouseEvent): void {
  if (event.target === event.currentTarget) close();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) {
    event.stopPropagation();
    close();
  }
}

window.addEventListener('keydown', onKeydown, true);

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown, true);
  renderToken += 1;
  releasePreview();
  if (toastTimer) clearTimeout(toastTimer);
  if (flashTimer) clearTimeout(flashTimer);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="share-backdrop"
      role="presentation"
      @click="onBackdrop"
    >
      <section
        class="share-sheet"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <div class="share-handle" />
        <header class="share-head">
          <div class="share-head__text">
            <h3 class="share-title">
              {{ title }}
            </h3>
            <p
              v-if="subtitle"
              class="share-subtitle"
            >
              {{ subtitle }}
            </p>
          </div>
          <button
            class="share-close"
            type="button"
            aria-label="关闭"
            @click="close"
          >
            <X
              :size="18"
              :stroke-width="1.8"
            />
          </button>
        </header>

        <div class="share-preview-wrap">
          <div
            v-if="loading"
            class="share-state"
          >
            <LoaderCircle
              :size="24"
              class="spin"
            />
            <span>正在生成分享图片…</span>
          </div>
          <div
            v-else-if="error"
            class="share-state share-state--error"
          >
            <span>{{ error }}</span>
            <button
              class="btn btn--sm"
              type="button"
              @click="build"
            >
              重试
            </button>
          </div>
          <template v-else-if="previewUrl">
            <div class="share-preview">
              <img
                :src="previewUrl"
                :alt="title"
                class="share-preview__img"
              >
            </div>
            <p class="share-meta">
              PNG · {{ imageWidth }} × {{ imageHeight }} 像素
              <span class="share-meta__dot">·</span>
              <span class="share-meta__name">{{ fileName }}</span>
            </p>
          </template>
        </div>

        <div class="share-actions">
          <button
            class="share-btn share-btn--primary"
            :class="{ 'is-flash': flash === 'save' }"
            type="button"
            :disabled="loading || !blob || rendering"
            @click="onSave"
          >
            <Check
              v-if="flash === 'save'"
              :size="17"
              :stroke-width="2"
            />
            <ImageDown
              v-else
              :size="17"
              :stroke-width="1.8"
            />
            <span>保存图片</span>
          </button>
          <button
            class="share-btn"
            :class="{ 'is-flash': flash === 'share' }"
            type="button"
            :disabled="loading || !blob || rendering"
            @click="onSystemShare"
          >
            <Share2
              :size="16"
              :stroke-width="1.8"
            />
            <span>系统分享</span>
          </button>
          <button
            class="share-btn"
            :class="{ 'is-flash': flash === 'copy' }"
            type="button"
            :disabled="loading || !blob || rendering"
            @click="onCopy"
          >
            <Check
              v-if="flash === 'copy'"
              :size="16"
              :stroke-width="2"
            />
            <Copy
              v-else
              :size="16"
              :stroke-width="1.8"
            />
            <span>复制图片</span>
          </button>
        </div>

        <p class="share-hint">
          手机端点击「保存图片」后图片会存入相册或下载目录；微信 / 小红书等应用内可长按预览图保存。
          <template v-if="!canSystemShare">
            当前浏览器不支持带文件的系统分享，可用保存图片或复制图片。
          </template>
        </p>

        <div
          class="share-toast"
          :class="{ show: Boolean(toast) }"
          role="status"
          aria-live="polite"
        >
          {{ toast }}
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.share-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.5);
  animation: share-fade 0.18s ease;
}

.share-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 560px;
  max-height: 92dvh;
  overflow-y: auto;
  padding: 10px 16px calc(14px + env(safe-area-inset-bottom, 0px));
  border: 1px solid var(--border-strong);
  border-bottom: 0;
  border-radius: 22px 22px 0 0;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(28px) saturate(175%);
  -webkit-backdrop-filter: blur(28px) saturate(175%);
  animation: share-up 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
}

.share-handle {
  width: 34px;
  height: 4px;
  margin: 0 auto 2px;
  border-radius: 999px;
  background: var(--border-strong);
}

.share-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.share-head__text {
  min-width: 0;
}

.share-title {
  margin: 0;
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.share-subtitle {
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--surface-subtle);
  color: var(--text-muted);
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    transform 0.1s ease;
}

.share-close:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.share-close:active {
  transform: scale(0.92);
}

.share-preview-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 220px;
  align-items: center;
  justify-content: center;
}

.share-preview {
  display: flex;
  justify-content: center;
  width: 100%;
  max-height: min(50dvh, 460px);
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 16px;
  background:
    radial-gradient(circle at 18% 12%, rgba(37, 99, 235, 0.1), transparent 46%),
    var(--surface-subtle);
  padding: 10px;
}

.share-preview__img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  height: auto;
  border-radius: 10px;
  object-fit: contain;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.12);
  -webkit-touch-callout: default;
  user-select: none;
}

.share-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 200px;
  padding: 16px;
  border: 1px dashed var(--border-strong);
  border-radius: 16px;
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
}

.share-state--error {
  color: var(--danger);
}

.share-meta {
  margin: 0;
  overflow: hidden;
  max-width: 100%;
  color: var(--text-muted);
  font-size: 11.5px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-meta__dot {
  margin: 0 4px;
}

.share-meta__name {
  font-family: var(--font-mono);
}

.share-actions {
  display: grid;
  grid-template-columns: 1.15fr 1fr 1fr;
  gap: 8px;
}

.share-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 44px;
  padding: 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease,
    transform 0.1s ease,
    opacity 0.14s ease;
}

.share-btn:hover:not(:disabled) {
  background: var(--surface-subtle);
}

.share-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.share-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.share-btn--primary {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--accent-contrast);
}

.share-btn--primary:hover:not(:disabled) {
  background: var(--accent);
  filter: brightness(1.06);
}

.share-btn.is-flash {
  border-color: var(--success);
  background: var(--success);
  color: #ffffff;
}

.share-hint {
  margin: 0;
  color: var(--text-muted);
  font-size: 11.5px;
  line-height: 1.55;
}

.share-toast {
  position: fixed;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 120px);
  z-index: 90;
  max-width: calc(100vw - 32px);
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--text);
  box-shadow: var(--shadow-md);
  color: var(--bg);
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  pointer-events: none;
  opacity: 0;
  transform: translateX(-50%) translateY(10px);
  transition:
    opacity 0.16s ease,
    transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.share-toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.spin {
  animation: share-spin 1s linear infinite;
}

@keyframes share-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes share-up {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes share-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (min-width: 768px) {
  .share-backdrop {
    align-items: center;
    padding: 24px;
  }

  .share-sheet {
    max-height: 88dvh;
    padding: 18px;
    border: 1px solid var(--border-strong);
    border-radius: 22px;
  }

  .share-handle {
    display: none;
  }

  .share-toast {
    bottom: 40px;
  }
}

@media (max-width: 360px) {
  .share-actions {
    grid-template-columns: 1fr 1fr;
  }

  .share-btn--primary {
    grid-column: 1 / -1;
  }
}
</style>
