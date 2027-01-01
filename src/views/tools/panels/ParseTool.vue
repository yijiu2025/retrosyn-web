<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, Copy, FlaskConical, LoaderCircle } from '@lucide/vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { parseStructure } from '@/api/retrosyn';
import { ApiError } from '@/api/http/client';

const input = ref('');
const parsing = ref(false);
const error = ref('');
const note = ref('');
const canonical = ref('');
const formula = ref('');
const mw = ref<number | undefined>(undefined);
const atoms = ref<number | undefined>(undefined);
const ok = ref(false);
const copied = ref(false);

const hasResult = computed(() => Boolean(canonical.value));

function isClientError(err: unknown): boolean {
  return err instanceof ApiError && err.code >= 400 && err.code < 500;
}

async function parse(): Promise<void> {
  error.value = '';
  note.value = '';
  ok.value = false;
  const raw = input.value.trim();
  if (!raw) {
    error.value = '请输入 SMILES';
    return;
  }
  parsing.value = true;
  canonical.value = '';
  formula.value = '';
  mw.value = undefined;
  atoms.value = undefined;
  try {
    const res = await parseStructure(raw);
    if (!res.ok) throw new Error(res.error || '结构无法解析');
    canonical.value = res.canonical_smiles || res.smiles || raw;
    formula.value = res.formula || '';
    mw.value = res.molecular_weight;
    atoms.value = res.n_atoms;
    ok.value = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '结构解析失败';
    if (!isClientError(err) || (err instanceof ApiError && (err.code === 401 || err.code === 403))) {
      canonical.value = raw;
      ok.value = true;
      note.value = `${msg}；已保留本地 SMILES，联网后可重新规范化`;
    } else {
      error.value = msg;
    }
  } finally {
    parsing.value = false;
  }
}

async function copySmiles(): Promise<void> {
  if (!canonical.value) return;
  try {
    await navigator.clipboard?.writeText(canonical.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1600);
  } catch {
    error.value = '复制失败，请手动长按选择文本';
  }
}

const examples = ['O=C(O)c1ccccc1O', 'CC(=O)Oc1ccccc1C(=O)O', 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C'];

function useExample(value: string): void {
  input.value = value;
  void parse();
}
</script>

<template>
  <article class="glass-card tool-panel stack">
    <div class="field">
      <label for="tool-smiles">SMILES</label>
      <textarea
        id="tool-smiles"
        v-model="input"
        class="textarea mono"
        rows="3"
        placeholder="例如：O=C(O)c1ccccc1O"
        @keydown.ctrl.enter="parse"
      />
    </div>

    <div class="row row--wrap">
      <button
        class="btn btn--primary"
        type="button"
        :disabled="parsing"
        @click="parse"
      >
        <LoaderCircle
          v-if="parsing"
          :size="15"
          class="spin"
        />
        <FlaskConical
          v-else
          :size="15"
        />
        {{ parsing ? '解析中…' : '解析结构' }}
      </button>
    </div>

    <div class="stack-sm">
      <span class="caption">试试示例：</span>
      <div class="row row--wrap">
        <button
          v-for="item in examples"
          :key="item"
          class="example-chip mono"
          type="button"
          @click="useExample(item)"
        >
          {{ item }}
        </button>
      </div>
    </div>

    <div
      v-if="error"
      class="error-text"
    >
      {{ error }}
    </div>

    <template v-if="hasResult">
      <div class="divider" />
      <div class="result-block stack">
        <div class="row row--between row--wrap">
          <div class="row">
            <strong>解析结果</strong>
            <span
              v-if="ok && formula"
              class="chip chip--primary"
            >已规范化</span>
            <span
              v-else
              class="chip"
            >本地 SMILES</span>
          </div>
          <button
            class="btn btn--sm"
            type="button"
            @click="copySmiles"
          >
            <component
              :is="copied ? Check : Copy"
              :size="14"
            />
            {{ copied ? '已复制' : '复制 SMILES' }}
          </button>
        </div>

        <div class="structure-box">
          <StructurePreview
            :smiles="canonical"
            crisp
          />
        </div>

        <div class="mono muted smiles-text">
          {{ canonical }}
        </div>

        <div class="row row--wrap">
          <span
            v-if="formula"
            class="chip"
          >分子式 {{ formula }}</span>
          <span
            v-if="mw"
            class="chip"
          >MW {{ mw.toFixed(2) }}</span>
          <span
            v-if="atoms"
            class="chip"
          >重原子 {{ atoms }}</span>
        </div>

        <div
          v-if="note"
          class="caption"
        >
          {{ note }}
        </div>
      </div>
    </template>
  </article>
</template>

<style scoped>
.tool-panel {
  overflow: hidden;
}

.example-chip {
  min-height: 30px;
  max-width: 100%;
  padding: 0 10px;
  overflow: hidden;
  border: 1px dashed var(--border-strong);
  border-radius: 9px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.example-chip:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.result-block {
  gap: 10px;
}

.structure-box {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--chem-bg);
}

.structure-box :deep(.structure-preview) {
  min-height: 180px;
  border: 0;
  border-radius: 0;
}

.smiles-text {
  font-size: 12px;
  word-break: break-all;
}
</style>
