<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search } from '@lucide/vue';
import StructurePreview from '@/components/mol/StructurePreview.vue';
import { COMMON_REAGENTS } from '@/local/reagents';

const keyword = ref('');
const kind = ref<'all' | 'solvent' | 'reagent' | 'base' | 'acid'>('all');
const expanded = ref('');

const kinds: Array<{ key: typeof kind.value; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'solvent', label: '溶剂' },
  { key: 'reagent', label: '试剂' },
  { key: 'base', label: '碱' },
  { key: 'acid', label: '酸' }
];

const likeClass: Record<string, string> = {
  solvent: 'chip--primary',
  reagent: '',
  base: 'chip--warning',
  acid: 'chip--success'
};

const kindLabel: Record<string, string> = {
  solvent: '溶剂',
  reagent: '试剂',
  base: '碱',
  acid: '酸'
};

const list = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return COMMON_REAGENTS.filter(item => {
    if (kind.value !== 'all' && item.kind !== kind.value) return false;
    if (!q) return true;
    return [item.name, item.cas || ''].some(value => value.toLowerCase().includes(q));
  });
});

function toggle(name: string): void {
  expanded.value = expanded.value === name ? '' : name;
}
</script>

<template>
  <article class="glass-card tool-panel stack">
    <div class="search-box">
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="search-box__input"
        placeholder="搜索名称或 CAS"
      >
    </div>

    <div class="chips-row">
      <button
        v-for="item in kinds"
        :key="item.key"
        class="chip"
        :class="{ 'is-active': kind === item.key }"
        type="button"
        @click="kind = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      v-if="list.length === 0"
      class="empty"
    >
      没有匹配的试剂
    </div>

    <div
      v-else
      class="reagent-list"
    >
      <div
        v-for="item in list"
        :key="item.name"
        class="reagent-row"
        :class="{ 'is-open': expanded === item.name }"
        role="button"
        tabindex="0"
        @click="toggle(item.name)"
        @keyup.enter="toggle(item.name)"
      >
        <div class="reagent-row__main">
          <div class="reagent-row__structure">
            <StructurePreview
              :smiles="item.smiles"
              crisp
            />
          </div>
          <div class="reagent-row__text">
            <div class="row row--wrap">
              <strong>{{ item.name }}</strong>
              <span
                v-if="item.kind"
                class="chip"
                :class="likeClass[item.kind]"
              >{{ kindLabel[item.kind] }}</span>
            </div>
            <span class="caption">
              {{ [item.cas, item.mw ? `MW ${item.mw}` : ''].filter(Boolean).join(' · ') }}
            </span>
          </div>
        </div>
        <div
          v-if="expanded === item.name"
          class="reagent-row__detail"
        >
          <div class="detail-grid">
            <span>CAS</span>
            <span class="mono">{{ item.cas || '—' }}</span>
            <span>分子量</span>
            <span>{{ item.mw ? `${item.mw} g/mol` : '—' }}</span>
            <span>密度</span>
            <span>{{ item.density ? `${item.density} g/mL` : '—' }}</span>
            <span>纯度</span>
            <span>{{ item.purity ? `${item.purity}%` : '—' }}</span>
          </div>
          <div class="smiles-line mono">
            {{ item.smiles }}
          </div>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.tool-panel {
  overflow: hidden;
}

.reagent-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}

.reagent-row {
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.reagent-row:last-child {
  border-bottom: 0;
}

.reagent-row:hover {
  background: var(--surface-subtle);
}

.reagent-row__main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.reagent-row__structure {
  width: 72px;
  height: 48px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--chem-bg);
}

.reagent-row__structure :deep(.structure-preview) {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.reagent-row__structure :deep(.structure-preview__img) {
  max-width: 100%;
  max-height: 100%;
}

.reagent-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.reagent-row__text strong {
  font-size: 14px;
  font-weight: 600;
}

.reagent-row__text .caption {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reagent-row__detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-strong);
}

.detail-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  font-size: 12px;
}

.detail-grid > span:nth-child(odd) {
  color: var(--text-muted);
}

.smiles-line {
  font-size: 12px;
  color: var(--text-muted);
  word-break: break-all;
}
</style>
