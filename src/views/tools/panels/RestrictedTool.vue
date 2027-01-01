<script setup lang="ts">
import { ref } from 'vue';
import { LoaderCircle, ShieldAlert } from '@lucide/vue';
import StructurePicker from '@/components/mol/StructurePicker.vue';
import { checkRestricted, type RestrictedCheckResult } from '@/api/retrosyn';
import type { StructurePick } from '@/utils/structurePick';

const name = ref('');
const smiles = ref('');
const cas = ref('');
const checking = ref(false);
const checkError = ref('');
const checkResult = ref<RestrictedCheckResult | null>(null);

function onStructurePicked(pick: StructurePick): void {
  checkError.value = '';
  smiles.value = pick.smiles;
  if (pick.name && !name.value.trim()) name.value = pick.name;
  if (pick.cas && !cas.value.trim()) cas.value = pick.cas;
}

async function runCheck(): Promise<void> {
  checkError.value = '';
  checkResult.value = null;
  if (!name.value.trim() && !smiles.value.trim() && !cas.value.trim()) {
    checkError.value = '请填写名称、CAS，或先选择 / 绘制结构式';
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
  <article class="glass-card tool-panel stack">
    <p class="caption tool-hint">
      检查物质是否属于毒品 / 管制化学品范围；毒品仅支持识别与安全法规信息，禁止生成合成路线与条件。
    </p>

    <div class="row row--wrap field-row">
      <div class="field">
        <label for="tool-name">名称</label>
        <input
          id="tool-name"
          v-model="name"
          class="input"
          placeholder="中文 / 英文名"
        >
      </div>
      <div class="field">
        <label for="tool-cas">CAS</label>
        <input
          id="tool-cas"
          v-model="cas"
          class="input"
          placeholder="537-46-2"
        >
      </div>
    </div>

    <div class="field">
      <label>结构式（选填：从库里搜 / 画 / 拍照）</label>
      <StructurePicker
        :current-smiles="smiles"
        :current-name="name"
        @select="onStructurePicked"
      />
    </div>

    <div class="row">
      <button
        class="btn btn--primary"
        type="button"
        :disabled="checking"
        @click="runCheck"
      >
        <LoaderCircle
          v-if="checking"
          :size="15"
          class="spin"
        />
        <ShieldAlert
          v-else
          :size="15"
        />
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
      class="result-block stack"
    >
      <template v-if="checkResult.blocked">
        <strong class="danger-title">命中管制范围</strong>
        <div
          v-for="match in checkResult.matches"
          :key="match.key"
          class="match-row"
        >
          <strong>{{ match.name }}</strong>
          <span class="caption">
            {{ [match.category, match.matchedBy].filter(Boolean).join(' · ') }}
          </span>
        </div>
      </template>
      <template v-else>
        <strong class="ok-title">未命中本地管制词表</strong>
        <span class="caption">仍请遵守当地法规；结果仅供参考。</span>
      </template>
    </div>
  </article>
</template>

<style scoped>
.tool-panel {
  overflow: hidden;
}

.tool-hint {
  margin: 0;
}

.field-row {
  align-items: flex-end;
}

.field-row > .field {
  flex: 1;
  min-width: 150px;
}

.result-block {
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-subtle);
  gap: 8px;
}

.danger-title {
  color: var(--danger);
}

.ok-title {
  color: var(--success);
}

.match-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--danger-soft);
}
</style>
