<script setup lang="ts">
import { computed, defineAsyncComponent, type Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft } from '@lucide/vue';
import { findTool, type ToolKey } from './toolList';

const route = useRoute();
const router = useRouter();

const toolKey = computed(() => String(route.params.toolKey || ''));

const panels: Record<ToolKey, Component> = {
  compound: defineAsyncComponent(() => import('./panels/CompoundSearchTool.vue')),
  stoich: defineAsyncComponent(() => import('./panels/StoichTool.vue')),
  ocr: defineAsyncComponent(() => import('./panels/OcrTool.vue')),
  draw: defineAsyncComponent(() => import('./panels/DrawTool.vue')),
  structure: defineAsyncComponent(() => import('./panels/ParseTool.vue')),
  reagents: defineAsyncComponent(() => import('./panels/ReagentsTool.vue')),
  restricted: defineAsyncComponent(() => import('./panels/RestrictedTool.vue'))
};

const tool = computed(() => findTool(toolKey.value));
const panel = computed(() => (tool.value ? panels[tool.value.key] : null));

function goBack(): void {
  void router.push({ name: 'tools' });
}
</script>

<template>
  <section class="page tool-detail">
    <div
      v-if="!tool"
      class="empty"
    >
      <div>工具不存在</div>
      <button
        class="btn btn--sm"
        type="button"
        @click="goBack"
      >
        返回工具列表
      </button>
    </div>

    <template v-else>
      <header class="tool-head">
        <span class="tool-head__icon">
          <component
            :is="tool.icon"
            :size="22"
            :stroke-width="1.7"
          />
        </span>
        <div class="tool-head__meta">
          <h1 class="tool-head__title">
            {{ tool.name }}
          </h1>
          <span class="caption">{{ tool.desc }}</span>
        </div>
        <button
          class="btn btn--ghost btn--sm tool-head__back"
          type="button"
          @click="goBack"
        >
          <ArrowLeft :size="14" />
          全部工具
        </button>
      </header>

      <component
        :is="panel"
        v-if="panel"
        :key="tool.key"
      />
    </template>
  </section>
</template>

<style scoped>
.tool-detail {
  max-width: 920px;
}

.tool-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

.tool-head__icon {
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

.tool-head__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.tool-head__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
}

.tool-head__back {
  flex-shrink: 0;
  white-space: nowrap;
}

@media (max-width: 767px) {
  /* 手机端顶栏已有返回箭头，头部不再重复「全部工具」按钮 */
  .tool-head__back {
    display: none;
  }
}
</style>
