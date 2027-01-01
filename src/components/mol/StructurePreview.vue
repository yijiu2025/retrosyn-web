<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { Atom } from '@lucide/vue';
import SmilesDrawer from 'smiles-drawer';
import { depictStructure } from '@/api/retrosyn';

const props = defineProps<{
  smiles: string;
  compact?: boolean;
  /** 大字号渲染，用于项目卡片等需要清晰辨识结构式的场景 */
  crisp?: boolean;
}>();

const svgDataUrl = ref('');
const loading = ref(false);
const failed = ref(false);
let themeObserver: MutationObserver | null = null;

const imgSrc = computed(() => svgDataUrl.value);

function currentTheme(): 'light' | 'dark' {
  const root = document.documentElement;
  return root.dataset.theme === 'dark' || root.classList.contains('dark') ? 'dark' : 'light';
}

function toDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

function serializeSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return new XMLSerializer().serializeToString(clone);
}

function drawLocal(smiles: string, theme: 'light' | 'dark'): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      SmilesDrawer.parse(
        smiles,
        (tree: unknown) => {
          try {
            const drawer = new SmilesDrawer.SvgDrawer({
              width: 320,
              height: 220,
              padding: 12,
              compactDrawing: true,
              terminalCarbons: false,
              fontSizeLarge: props.crisp ? 16 : 11,
              fontSizeSmall: props.crisp ? 11 : 8
            });
            const svgEl = drawer.draw(tree, null, theme, false);
            if (!svgEl) {
              reject(new Error('empty svg'));
              return;
            }
            resolve(toDataUrl(serializeSvg(svgEl)));
          } catch (err) {
            reject(err);
          }
        },
        (err: unknown) => reject(err)
      );
    } catch (err) {
      reject(err);
    }
  });
}

async function load(): Promise<void> {
  const smiles = props.smiles.trim();
  failed.value = false;
  if (!smiles) {
    svgDataUrl.value = '';
    return;
  }
  const theme = currentTheme();
  const cacheKey = `${smiles}::${props.compact ? 'c' : 'f'}::${props.crisp ? 'h' : 'n'}::${theme}`;
  const cached = svgCache.get(cacheKey);
  if (cached) {
    svgDataUrl.value = cached;
    return;
  }
  loading.value = true;
  try {
    const local = await drawLocal(smiles, theme);
    svgCache.set(cacheKey, local);
    svgDataUrl.value = local;
  } catch {
    try {
      const res = await depictStructure(smiles);
      if (res.ok && res.data) {
        const url = toDataUrl(res.data);
        svgCache.set(cacheKey, url);
        svgDataUrl.value = url;
      } else {
        failed.value = true;
      }
    } catch {
      failed.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.smiles, props.compact, props.crisp],
  () => {
    void load();
  },
  { immediate: true }
);

onMounted(() => {
  themeObserver = new MutationObserver(() => {
    void load();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'class']
  });
});

onUnmounted(() => {
  themeObserver?.disconnect();
  themeObserver = null;
});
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
      <span
        v-else-if="!compact"
        class="mono"
      >{{ smiles || '未填写 SMILES' }}</span>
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
  background: var(--chem-bg);
  color: var(--chem-stroke);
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
  padding: 4px;
  text-align: center;
}

.structure-preview__icon {
  opacity: 0.45;
}
</style>
