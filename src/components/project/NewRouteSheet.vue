<script setup lang="ts">
import { ref } from 'vue';
import { Bot, GitBranch, PencilRuler, PenLine, Sparkles, X } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { RouteRecord } from '@/local/types';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  close: [];
  created: [route: RouteRecord, aiSingle: boolean];
}>();

const store = useRetrosynStore();
const busy = ref(false);
const error = ref('');

async function pick(mode: 'auto_step' | 'manual_step', name: string): Promise<void> {
  error.value = '';
  busy.value = true;
  try {
    const route = await store.createRoute(props.projectId, name);
    await storeSaveMode(route, mode);
    emit('created', route, mode === 'auto_step');
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建路线失败';
  } finally {
    busy.value = false;
  }
}

async function storeSaveMode(route: RouteRecord, mode: RouteRecord['creationMode']): Promise<void> {
  route.creationMode = mode;
  await store.saveRouteMeta(route.id, { creationMode: mode });
}
</script>

<template>
  <div
    v-if="open"
    class="sheet-backdrop"
    @click.self="emit('close')"
  >
    <section
      class="sheet glass-card"
      role="dialog"
      aria-modal="true"
      aria-label="新建路线"
    >
      <header class="row row--between">
        <div>
          <h2 class="sheet-title">
            新建路线
          </h2>
          <div class="caption">
            选择路线的创建方式
          </div>
        </div>
        <button
          class="btn btn--ghost btn--sm"
          type="button"
          aria-label="关闭"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </header>

      <div class="stack">
        <div class="route-option is-disabled">
          <Bot :size="20" />
          <div
            class="stack"
            style="gap: 2px; flex: 1"
          >
            <strong>AI 自动多步</strong>
            <span class="caption">模型参数页 + 多步搜索（待接入模型服务与进度流）</span>
          </div>
          <span class="chip">待接入</span>
        </div>

        <button
          class="route-option"
          type="button"
          :disabled="busy"
          @click="pick('auto_step', 'AI 单步路线')"
        >
          <Sparkles :size="20" />
          <div
            class="stack"
            style="gap: 2px; flex: 1; text-align: left"
          >
            <strong>AI 单步分析</strong>
            <span class="caption">输入/沿用目标产物 → 预测前体候选 → 采用后追加步骤</span>
          </div>
          <span class="caption">进入 →</span>
        </button>

        <button
          class="route-option"
          type="button"
          :disabled="busy"
          @click="pick('manual_step', '逐步生成路线')"
        >
          <GitBranch :size="20" />
          <div
            class="stack"
            style="gap: 2px; flex: 1; text-align: left"
          >
            <strong>逐步生成</strong>
            <span class="caption">创建空路线，在步骤链上逐步添加/分析前体</span>
          </div>
          <span class="caption">进入 →</span>
        </button>

        <div class="route-option is-disabled">
          <PencilRuler :size="20" />
          <div
            class="stack"
            style="gap: 2px; flex: 1"
          >
            <strong>手动画路线</strong>
            <span class="caption">路线画布（分子节点 / 反应箭头 / 布局，后续接入）</span>
          </div>
          <span class="chip">待接入</span>
        </div>

        <button
          class="route-option"
          type="button"
          :disabled="busy"
          @click="pick('manual_step', '手动路线')"
        >
          <PenLine :size="20" />
          <div
            class="stack"
            style="gap: 2px; flex: 1; text-align: left"
          >
            <strong>空白手动路线</strong>
            <span class="caption">直接创建空路线，手动添加步骤与条件</span>
          </div>
          <span class="caption">进入 →</span>
        </button>

        <div
          v-if="error"
          class="error-text"
        >
          {{ error }}
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.35);
}

.sheet {
  width: 100%;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 16px calc(18px + env(safe-area-inset-bottom));
  border-radius: 20px 20px 0 0;
  background: var(--rs-surface-solid);
}

.sheet-title {
  margin: 0;
  font-size: var(--rs-font-heading);
}

.route-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 60px;
  padding: 12px;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
  color: var(--rs-text);
  cursor: pointer;
  text-align: left;
}

.route-option:hover:not(.is-disabled) {
  border-color: var(--rs-primary);
}

.route-option.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (min-width: 640px) {
  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }

  .sheet {
    border-radius: var(--rs-radius);
  }
}
</style>
