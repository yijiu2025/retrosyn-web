<script setup lang="ts">
import { ref } from 'vue';
import { Camera, ShieldAlert } from '@lucide/vue';
import StoichTable from '@/components/StoichTable.vue';
import { checkRestricted, ocrImage, type RestrictedCheckResult } from '@/api/retrosyn';
import type { StoichRow } from '@/local/types';

const rows = ref<StoichRow[]>([
  { id: 'base', name: '底物', mw: undefined, equiv: 1, purity: 100, unit: 'mg' }
]);
const baseMmol = ref(1);

const name = ref('');
const smiles = ref('');
const cas = ref('');
const checking = ref(false);
const checkError = ref('');
const checkResult = ref<RestrictedCheckResult | null>(null);

const ocrInput = ref<HTMLInputElement | null>(null);
const ocrBusy = ref(false);
const ocrError = ref('');
const ocrText = ref('');

function copyOcr(): void {
  void navigator.clipboard?.writeText(ocrText.value);
}

function pickOcrFile(): void {
  ocrInput.value?.click();
}

async function onOcrFile(event: Event): Promise<void> {
  ocrError.value = '';
  ocrText.value = '';
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  ocrBusy.value = true;
  try {
    const result = await ocrImage(file);
    if (!result.ok) throw new Error(result.error || 'OCR 识别失败');
    ocrText.value = result.text || '';
    if (!ocrText.value) ocrError.value = '未识别到文字';
  } catch (err) {
    ocrError.value = err instanceof Error ? err.message : '识别失败（需登录并连接服务器）';
  } finally {
    ocrBusy.value = false;
    if (ocrInput.value) ocrInput.value.value = '';
  }
}

async function runCheck(): Promise<void> {
  checkError.value = '';
  checkResult.value = null;
  if (!name.value.trim() && !smiles.value.trim() && !cas.value.trim()) {
    checkError.value = '请填写名称、SMILES 或 CAS 至少一项';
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
</script>

<template>
  <section class="page">
    <header>
      <h1 style="margin: 0; font-size: var(--rs-font-heading)">
        工具
      </h1>
      <div class="caption">
        本地投料计算与管制物质检查
      </div>
    </header>


    <article class="glass-card stack">
      <div class="row">
        <Camera :size="18" />
        <h2
          class="tool-title"
          style="margin: 0"
        >
          拍照 OCR 识别
        </h2>
      </div>
      <p
        class="caption"
        style="margin: 0"
      >
        拍摄试剂瓶标签并识别文字，再复制到名称/CAS 搜索或项目目标。
      </p>
      <div class="row row--wrap">
        <button
          class="btn btn--primary"
          type="button"
          :disabled="ocrBusy"
          @click="pickOcrFile"
        >
          {{ ocrBusy ? '识别中…' : '选择/拍摄图片' }}
        </button>
        <input
          ref="ocrInput"
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          @change="onOcrFile"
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
        class="glass-card stack"
        style="gap: 6px"
      >
        <div class="row row--between">
          <strong>识别结果</strong>
          <button
            class="btn btn--sm"
            type="button"
            @click="copyOcr"
          >
            复制
          </button>
        </div>
        <pre class="pre">{{ ocrText }}</pre>
      </div>
    </article>

    <article class="glass-card stack">
      <h2 class="tool-title">
        投料计算器
      </h2>
      <p
        class="caption"
        style="margin: 0"
      >
        支持 MW、当量、纯度（如 NaH 60%）、密度与体积换算；数据不会上传。
      </p>
      <StoichTable
        v-model="rows"
        v-model:base-mmol="baseMmol"
      />
    </article>

    <article class="glass-card stack">
      <div class="row">
        <ShieldAlert :size="18" />
        <h2
          class="tool-title"
          style="margin: 0"
        >
          管制物质检查
        </h2>
      </div>
      <p
        class="caption"
        style="margin: 0"
      >
        检查物质是否属于毒品/管制化学品范围；毒品仅支持识别与安全/法规信息，禁止生成合成路线与条件。
      </p>
      <div class="row row--wrap">
        <div
          class="field"
          style="flex: 1; min-width: 160px"
        >
          <label>名称</label>
          <input
            v-model="name"
            class="input"
            placeholder="中文/英文名"
          >
        </div>
        <div
          class="field"
          style="flex: 1; min-width: 160px"
        >
          <label>CAS</label>
          <input
            v-model="cas"
            class="input"
            placeholder="537-46-2"
          >
        </div>
      </div>
      <div class="field">
        <label>SMILES</label>
        <input
          v-model="smiles"
          class="input mono"
          placeholder="CNC(C)CC1=CC=CC=C1"
        >
      </div>
      <div class="row">
        <button
          class="btn btn--primary"
          type="button"
          :disabled="checking"
          @click="runCheck"
        >
          {{ checking ? '检查中…' : '开始检查' }}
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
        class="stack"
        style="gap: 6px"
      >
        <div
          v-if="checkResult.blocked"
          class="error-text"
        >
          命中管制范围：{{ checkResult.matches.map(m => m.name).join('、') }}
        </div>
        <div
          v-else
          class="success-text"
        >
          未命中本地管制词表（仍请遵守当地法规）
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.tool-title {
  margin: 0;
  font-size: var(--rs-font-title);
}

.pre {
  margin: 0;
  white-space: pre-wrap;
  font-family: inherit;
  font-size: var(--rs-font-body);
}
</style>
