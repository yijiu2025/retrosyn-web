<script setup lang="ts">
import { ref } from 'vue';
import { Check, Copy, Eraser, LoaderCircle } from '@lucide/vue';
import StructureEditor from '@/components/mol/StructureEditor.vue';

const editorRef = ref<InstanceType<typeof StructureEditor> | null>(null);
const smiles = ref('');
const molfile = ref('');
const busy = ref<'smiles' | 'mol' | ''>('');
const error = ref('');
const copied = ref(false);

async function exportStructure(kind: 'smiles' | 'mol'): Promise<void> {
  error.value = '';
  const editor = editorRef.value;
  if (!editor) {
    error.value = '画板尚未加载完成';
    return;
  }
  busy.value = kind;
  try {
    const empty = await editor.isEmpty();
    if (empty) {
      error.value = '画布为空，请先绘制结构';
      return;
    }
    if (kind === 'smiles') {
      smiles.value = (await editor.getSmiles()).trim();
      molfile.value = '';
    } else {
      molfile.value = (await editor.getMolfile()).trim();
      smiles.value = '';
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导出失败';
  } finally {
    busy.value = '';
  }
}

async function clearCanvas(): Promise<void> {
  error.value = '';
  smiles.value = '';
  molfile.value = '';
  await editorRef.value?.clear();
}

async function copyResult(): Promise<void> {
  const text = smiles.value || molfile.value;
  if (!text) return;
  try {
    await navigator.clipboard?.writeText(text);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1600);
  } catch {
    error.value = '复制失败，请手动长按选择文本';
  }
}
</script>

<template>
  <article class="glass-card tool-panel stack">
    <div class="row row--wrap">
      <button
        class="btn btn--primary"
        type="button"
        :disabled="Boolean(busy)"
        @click="exportStructure('smiles')"
      >
        <LoaderCircle
          v-if="busy === 'smiles'"
          :size="15"
          class="spin"
        />
        <Check
          v-else
          :size="15"
        />
        获取 SMILES
      </button>
      <button
        class="btn"
        type="button"
        :disabled="Boolean(busy)"
        @click="exportStructure('mol')"
      >
        <LoaderCircle
          v-if="busy === 'mol'"
          :size="15"
          class="spin"
        />
        获取 MOL 文件
      </button>
      <button
        class="btn btn--ghost"
        type="button"
        @click="clearCanvas"
      >
        <Eraser :size="15" />
        清空画布
      </button>
    </div>

    <div
      v-if="error"
      class="error-text"
    >
      {{ error }}
    </div>

    <StructureEditor ref="editorRef" />

    <div
      v-if="smiles || molfile"
      class="result-block stack"
    >
      <div class="row row--between row--wrap">
        <strong>{{ smiles ? 'SMILES' : 'MOL 文件内容' }}</strong>
        <button
          class="btn btn--sm"
          type="button"
          @click="copyResult"
        >
          <component
            :is="copied ? Check : Copy"
            :size="14"
          />
          {{ copied ? '已复制' : '复制' }}
        </button>
      </div>
      <pre class="result-pre">{{ smiles || molfile }}</pre>
    </div>
  </article>
</template>

<style scoped>
.tool-panel {
  overflow: hidden;
}

.result-block {
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
  gap: 8px;
}

.result-pre {
  max-height: 220px;
  margin: 0;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.55;
}
</style>
