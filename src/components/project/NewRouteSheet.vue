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
  created: [route: RouteRecord, aiMode: 'single' | 'multi' | ''];
}>();

const store = useRetrosynStore();
const busy = ref(false);
const error = ref('');

async function pick(
  mode: 'auto_step' | 'manual_step',
  name: string,
  aiMode: 'single' | 'multi' | '' = ''
): Promise<void> {
  error.value = '';
  busy.value = true;
  try {
    const route = await store.createRoute(props.projectId, name);
    await storeSaveMode(route, mode);
    emit('created', route, aiMode);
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
      class="sheet"
      role="dialog"
      aria-modal="true"
      aria-label="新建合成路线"
      @click.stop
    >
      <div class="sheet-handle" />
      <header class="sheet-head">
        <div>
          <h2 class="sheet-title">
            新建合成路线
          </h2>
          <div class="caption">
            选择路线的创建方式
          </div>
        </div>
        <button
          class="icon-close"
          type="button"
          aria-label="关闭"
          @click="emit('close')"
        >
          <X
            :size="18"
            :stroke-width="1.6"
          />
        </button>
      </header>

      <div class="method-list">
        <button
          class="method-btn"
          type="button"
          :disabled="busy"
          @click="pick('auto_step', 'AI 多步搜索路线', 'multi')"
        >
          <span class="method-icon">
            <Bot
              :size="16"
              :stroke-width="1.6"
            />
          </span>
          <div class="method-text">
            <span class="method-name">AI 自动多步</span>
            <span class="method-desc">常驻引擎或上游 CLI 规划完整合成路线</span>
          </div>
          <span class="method-arrow">→</span>
        </button>

        <button
          class="method-btn"
          type="button"
          :disabled="busy"
          @click="pick('auto_step', 'AI 单步路线', 'single')"
        >
          <span class="method-icon">
            <Sparkles
              :size="16"
              :stroke-width="1.6"
            />
          </span>
          <div class="method-text">
            <span class="method-name">AI 单步分析</span>
            <span class="method-desc">预测目标产物的候选前体与反应条件</span>
          </div>
          <span class="method-arrow">→</span>
        </button>

        <button
          class="method-btn"
          type="button"
          :disabled="busy"
          @click="pick('manual_step', '逐步生成路线')"
        >
          <span class="method-icon">
            <GitBranch
              :size="16"
              :stroke-width="1.6"
            />
          </span>
          <div class="method-text">
            <span class="method-name">逐步生成</span>
            <span class="method-desc">创建空路线后按节点逐步分析并追加</span>
          </div>
          <span class="method-arrow">→</span>
        </button>

        <div class="method-btn is-disabled">
          <span class="method-icon">
            <PencilRuler
              :size="16"
              :stroke-width="1.6"
            />
          </span>
          <div class="method-text">
            <span class="method-name">手动画路线</span>
            <span class="method-desc">进入画布拖拽分子节点与反应箭头（后续接入）</span>
          </div>
          <span class="menu-tag">待接入</span>
        </div>

        <button
          class="method-btn"
          type="button"
          :disabled="busy"
          @click="pick('manual_step', '手动路线')"
        >
          <span class="method-icon">
            <PenLine
              :size="16"
              :stroke-width="1.6"
            />
          </span>
          <div class="method-text">
            <span class="method-name">空白手动路线</span>
            <span class="method-desc">手动录入每一步的反应物、条件与实验</span>
          </div>
          <span class="method-arrow">→</span>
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
  z-index: 70;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0;
  background: rgba(15, 23, 42, 0.4);
  animation: fade-in 0.18s ease;
}

.sheet {
  width: 100%;
  max-width: 520px;
  max-height: 86dvh;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 10px 16px calc(18px + env(safe-area-inset-bottom));
  border: 1px solid var(--border-strong);
  border-bottom: 0;
  border-radius: 22px 22px 0 0;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(26px) saturate(170%);
  -webkit-backdrop-filter: blur(26px) saturate(170%);
  animation: sheet-up 0.26s cubic-bezier(0.2, 0.9, 0.25, 1);
}

.sheet-handle {
  width: 34px;
  height: 4px;
  flex-shrink: 0;
  margin: 0 auto;
  border-radius: 999px;
  background: var(--border-strong);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.sheet-title {
  margin: 0 0 2px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.icon-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.icon-close:hover {
  background: var(--surface-subtle);
  color: var(--text);
}

.method-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.method-btn {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 11px 13px;
  border: 1px solid var(--border);
  border-radius: 13px;
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    transform 0.1s ease;
}

.method-btn:not(.is-disabled):hover {
  border-color: var(--border-strong);
  background: var(--surface-subtle);
}

.method-btn:not(.is-disabled):active {
  transform: scale(0.985);
}

.method-btn:disabled {
  opacity: 0.6;
  cursor: progress;
}

.method-btn.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.method-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
}

.method-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
  min-width: 0;
}

.method-name {
  font-size: 13.5px;
  font-weight: 600;
}

.method-desc {
  overflow: hidden;
  color: var(--text-muted);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.method-arrow {
  flex-shrink: 0;
  color: var(--text-tertiary);
  font-size: 13px;
}

.menu-tag {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--surface-subtle);
  color: var(--text-muted);
  font-size: 11px;
}

@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (min-width: 640px) {
  .sheet-backdrop {
    align-items: center;
    padding: 24px;
  }

  .sheet {
    max-height: 80dvh;
    padding: 16px 18px 18px;
    border: 1px solid var(--border-strong);
    border-radius: 20px;
  }

  .sheet-handle {
    display: none;
  }
}
</style>
