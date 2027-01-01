<script setup lang="ts">
import { computed, ref } from 'vue';
import { Camera, Copy, Check, LoaderCircle, ScanText, X } from '@lucide/vue';
import { ocrImage } from '@/api/retrosyn';

const ocrInput = ref<HTMLInputElement | null>(null);
const ocrBusy = ref(false);
const ocrError = ref('');
const ocrText = ref('');
const photoUrl = ref('');
const copied = ref(false);

const casList = computed(() => {
  const matches = ocrText.value.match(/\b\d{2,7}-\d{2}-\d\b/g) || [];
  return [...new Set(matches)];
});

function pickOcrFile(): void {
  ocrInput.value?.click();
}

async function onOcrFile(event: Event): Promise<void> {
  ocrError.value = '';
  ocrText.value = '';
  copied.value = false;
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (photoUrl.value) URL.revokeObjectURL(photoUrl.value);
  photoUrl.value = URL.createObjectURL(file);
  ocrBusy.value = true;
  try {
    const result = await ocrImage(file);
    if (!result.ok) throw new Error(result.error || 'OCR 识别失败');
    ocrText.value = result.text || '';
    if (!ocrText.value) ocrError.value = '未识别到文字';
  } catch (err) {
    ocrError.value = err instanceof Error ? err.message : '本地 OCR 识别失败';
  } finally {
    ocrBusy.value = false;
    if (ocrInput.value) ocrInput.value.value = '';
  }
}

function clearAll(): void {
  if (photoUrl.value) URL.revokeObjectURL(photoUrl.value);
  photoUrl.value = '';
  ocrText.value = '';
  ocrError.value = '';
  copied.value = false;
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard?.writeText(text);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1600);
  } catch {
    ocrError.value = '复制失败，请手动长按选择文本';
  }
}
</script>

<template>
  <article class="glass-card tool-panel stack">
    <div class="row row--between row--wrap">
      <div class="row row--wrap">
        <button
          class="btn btn--primary"
          type="button"
          :disabled="ocrBusy"
          @click="pickOcrFile"
        >
          <LoaderCircle
            v-if="ocrBusy"
            :size="16"
            class="spin"
          />
          <Camera
            v-else
            :size="16"
          />
          {{ ocrBusy ? '识别中…' : '拍照 / 选择图片' }}
        </button>
        <button
          v-if="photoUrl"
          class="btn"
          type="button"
          @click="clearAll"
        >
          <X :size="15" />
          清空
        </button>
      </div>
      <input
        ref="ocrInput"
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        @change="onOcrFile"
      >
    </div>

    <p class="caption tool-hint">
      <ScanText :size="14" />
      拍摄试剂瓶标签并识别文字，自动提取 CAS 号；需登录并连接服务器。
    </p>

    <div
      v-if="photoUrl"
      class="tool-photo-wrap"
    >
      <img
        :src="photoUrl"
        alt="待识别图片"
        class="tool-photo"
      >
    </div>

    <div
      v-if="ocrError"
      class="error-text"
    >
      {{ ocrError }}
    </div>

    <div
      v-if="ocrText"
      class="result-block stack"
    >
      <div class="row row--between row--wrap">
        <strong>识别结果</strong>
        <button
          class="btn btn--sm"
          type="button"
          @click="copyText(ocrText)"
        >
          <component
            :is="copied ? Check : Copy"
            :size="14"
          />
          {{ copied ? '已复制' : '复制全部' }}
        </button>
      </div>
      <pre class="pre result-pre">{{ ocrText }}</pre>
      <template v-if="casList.length">
        <div class="divider" />
        <div class="stack-sm">
          <span class="caption">提取到的 CAS 号</span>
          <div class="row row--wrap">
            <button
              v-for="cas in casList"
              :key="cas"
              class="cas-chip"
              type="button"
              @click="copyText(cas)"
            >
              {{ cas }}
              <Copy :size="12" />
            </button>
          </div>
        </div>
      </template>
    </div>
  </article>
</template>

<style scoped>
.tool-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
}

.tool-hint svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.tool-photo-wrap {
  display: flex;
  justify-content: center;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
}

.tool-photo {
  max-width: 100%;
  max-height: 240px;
  border-radius: 10px;
  object-fit: contain;
}

.result-block {
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
  gap: 8px;
}

.result-pre {
  max-height: 260px;
  margin: 0;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
}

.cas-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12px;
  cursor: pointer;
}

.cas-chip:active {
  transform: scale(0.97);
}
</style>
