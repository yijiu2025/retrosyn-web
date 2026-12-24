<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Atom } from '@lucide/vue';
import { depictStructure } from '@/api/retrosyn';

const props = defineProps<{
  smiles: string;
  compact?: boolean;
}>();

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
  const cached = svgCache.get(smiles);
  if (cached) {
    svgDataUrl.value = cached;
    return;
  }
  loading.value = true;
  try {
    const res = await depictStructure(smiles);
    if (res.ok && res.data) {
      const url = toDataUrl(res.data);
      svgCache.set(smiles, url);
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

<script lang="ts">
const svgCache = new Map<string, string>();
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
      <Atom
        :size="compact ? 22 : 28"
        :stroke-width="1.5"
        class="structure-preview__icon"
      />
      <span
        v-if="loading"
        class="caption"
      >结构加载中…</span>
      <template v-else-if="compact">
        <span class="caption">{{ failed ? '离线预览' : '暂无结构' }}</span>
      </template>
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
  min-height: 128px;
  padding: 10px;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: #ffffff;
  color: #475569;
}

:global([data-theme='dark']) .structure-preview {
  background: rgba(255, 255, 255, 0.94);
}

.structure-preview--compact {
  min-height: 84px;
  max-height: 104px;
  padding: 6px;
}

.structure-preview__img {
  display: block;
  max-width: 100%;
  max-height: 220px;
  object-fit: contain;
}

.structure-preview--compact .structure-preview__img {
  max-height: 88px;
}

.structure-preview__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  padding: 4px;
}

.structure-preview__icon {
  opacity: 0.45;
}

.structure-preview__fallback .caption {
  color: #64748b;
}
</style>
