<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { depictStructure } from '@/api/retrosyn';

const props = defineProps<{
  smiles: string;
  compact?: boolean;
}>();

const cache = new Map<string, string>();
const svgDataUrl = ref('');
const loading = ref(false);
const failed = ref(false);

const imgSrc = computed(() => svgDataUrl.value);

function toDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

async function load(): Promise<void> {
  const smiles = props.smiles.trim();
  failed.value = false;
  if (!smiles) {
    svgDataUrl.value = '';
    return;
  }
  const cached = cache.get(smiles);
  if (cached) {
    svgDataUrl.value = cached;
    return;
  }
  loading.value = true;
  try {
    const res = await depictStructure(smiles);
    if (res.ok && res.data) {
      const url = toDataUrl(res.data);
      cache.set(smiles, url);
      svgDataUrl.value = url;
    } else {
      failed.value = true;
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.smiles,
  () => {
    void load();
  },
  { immediate: true }
);
</script>

<template>
  <div
    class="structure-preview"
    :class="{ 'structure-preview--compact': compact }"
  >
    <img
      v-if="imgSrc"
      :src="imgSrc"
      alt="分子结构式"
      class="structure-preview__img"
    >
    <div
      v-else
      class="structure-preview__fallback"
    >
      <span
        v-if="loading"
        class="caption"
      >结构预览加载中…</span>
      <template v-else>
        <span class="mono">{{ smiles || '未填写 SMILES' }}</span>
        <span
          v-if="failed"
          class="caption"
        >预览需登录并连接服务器；离线将仅保存 SMILES</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.structure-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 8px;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-solid);
}

.structure-preview--compact {
  min-height: 72px;
  max-height: 96px;
  padding: 4px;
}

.structure-preview__img {
  display: block;
  max-width: 100%;
  max-height: 220px;
  object-fit: contain;
  background: #fff;
}

.structure-preview--compact .structure-preview__img {
  max-height: 80px;
}

.structure-preview__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}
</style>
