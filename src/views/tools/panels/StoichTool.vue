<script setup lang="ts">
import { ref } from 'vue';
import StoichTable from '@/components/StoichTable.vue';
import type { StoichRow } from '@/local/types';

const rows = ref<StoichRow[]>([
  { id: 'base', name: '底物', mw: undefined, equiv: 1, purity: 100, unit: 'mg' }
]);
const baseMmol = ref(1);
</script>

<template>
  <article class="glass-card tool-panel stack">
    <p class="caption tool-hint">
      支持 MW、当量、纯度（如 NaH 60%）、密度与体积换算；计算完全在本地完成，数据不会上传。
    </p>
    <StoichTable
      v-model="rows"
      v-model:base-mmol="baseMmol"
    />
  </article>
</template>

<style scoped>
.tool-hint {
  margin: 0;
}

.tool-panel {
  overflow: hidden;
}
</style>
