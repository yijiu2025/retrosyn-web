<script setup lang="ts">
import { ref } from 'vue';
import { ShieldAlert } from '@lucide/vue';
import StoichTable from '@/components/StoichTable.vue';
import { checkRestricted, type RestrictedCheckResult } from '@/api/retrosyn';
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
</style>
