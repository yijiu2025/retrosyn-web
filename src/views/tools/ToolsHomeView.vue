<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ChevronRight, Search } from '@lucide/vue';
import { TOOLS, type ToolKey } from './toolList';

defineOptions({ name: 'ToolsHomeView' });

const router = useRouter();
const keyword = ref('');

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return TOOLS;
  return TOOLS.filter(item =>
    [item.name, item.desc].some(value => value.toLowerCase().includes(q))
  );
});

function openTool(key: ToolKey): void {
  void router.push({ name: 'toolDetail', params: { toolKey: key } });
}
</script>

<template>
  <section class="page tools-page">
    <div class="search-box tools-search">
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="search-box__input"
        placeholder="搜索工具"
      >
    </div>

    <div
      v-if="filtered.length === 0"
      class="empty"
    >
      没有匹配的工具
    </div>

    <div
      v-else
      class="tool-grid"
    >
      <button
        v-for="tool in filtered"
        :key="tool.key"
        class="tool-tile"
        type="button"
        :data-tool="tool.key"
        @click="openTool(tool.key)"
      >
        <span class="tool-tile__icon">
          <component
            :is="tool.icon"
            :size="22"
            :stroke-width="1.7"
          />
        </span>
        <span class="tool-tile__name">{{ tool.name }}</span>
        <span class="tool-tile__meta">
          {{ tool.desc }}
        </span>
        <ChevronRight
          class="tool-tile__arrow"
          :size="16"
        />
      </button>
    </div>
  </section>
</template>

<style scoped>
.tools-page {
  max-width: 1080px;
}

.tools-search {
  max-width: 520px;
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.tool-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 132px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.12s ease;
}

.tool-tile:active {
  transform: scale(0.985);
}

.tool-tile:hover {
  border-color: var(--border-strong);
}

.tool-tile__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 13px;
  background: var(--accent-soft);
  color: var(--accent);
}

.tool-tile__name {
  padding-right: 16px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
}

.tool-tile__meta {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.tool-tile__arrow {
  position: absolute;
  right: 10px;
  bottom: 12px;
  color: var(--text-tertiary);
}

@media (min-width: 768px) {
  .tool-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }

  .tool-tile {
    min-height: 148px;
    padding: 18px;
  }

  .tool-tile__name {
    font-size: 15px;
  }

  .tool-tile__meta {
    font-size: 12px;
  }
}

@media (min-width: 1200px) {
  .tool-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
