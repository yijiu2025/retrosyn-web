<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch, type Component } from 'vue';
import { GlassCard } from '@thegw/liquidglass-vue';

interface ElasticTabItem {
  value: string;
  label: string;
  icon: Component;
}

const props = defineProps<{
  modelValue: string;
  items: ElasticTabItem[];
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const trackRef = ref<HTMLElement | null>(null);
const indicator = ref({ left: 0, width: 0, ready: false });
const moving = ref(false);
let observer: ResizeObserver | null = null;
let moveTimer: ReturnType<typeof setTimeout> | undefined;

function measure(): void {
  const track = trackRef.value;
  if (!track) return;
  const buttons = track.querySelectorAll<HTMLElement>('[data-tab]');
  const index = props.items.findIndex(item => item.value === props.modelValue);
  const button = buttons[index];
  if (!button) return;
  const trackRect = track.getBoundingClientRect();
  const rect = button.getBoundingClientRect();
  const wasReady = indicator.value.ready;
  indicator.value = {
    left: rect.left - trackRect.left,
    width: rect.width,
    ready: wasReady
  };
  if (!wasReady) {
    // 先无过渡写入初始尺寸，再开启过渡，避免首帧从 0 宽度弹开
    requestAnimationFrame(() => {
      indicator.value.ready = true;
    });
  }
}

function select(value: string): void {
  if (value === props.modelValue) return;
  moving.value = true;
  if (moveTimer) clearTimeout(moveTimer);
  moveTimer = setTimeout(() => {
    moving.value = false;
  }, 460);
  emit('update:modelValue', value);
}

watch(
  () => props.modelValue,
  async () => {
    await nextTick();
    measure();
  }
);

onMounted(() => {
  void nextTick(measure);
  if (typeof ResizeObserver !== 'undefined' && trackRef.value) {
    observer = new ResizeObserver(measure);
    observer.observe(trackRef.value);
  }
});

onUnmounted(() => {
  observer?.disconnect();
  if (moveTimer) clearTimeout(moveTimer);
});
</script>

<template>
  <GlassCard class="elastic-bar">
    <div
      ref="trackRef"
      class="elastic-bar__track"
    >
      <span
        class="elastic-bar__pill"
        :class="{ 'is-ready': indicator.ready, 'is-moving': moving }"
        :style="{ width: `${indicator.width}px`, transform: `translateX(${indicator.left}px)` }"
        aria-hidden="true"
      />
      <button
        v-for="item in items"
        :key="item.value"
        class="elastic-tab"
        :class="{ 'is-active': modelValue === item.value }"
        type="button"
        :aria-label="item.label"
        :aria-current="modelValue === item.value ? 'page' : undefined"
        :data-tab="item.value"
        @click="select(item.value)"
      >
        <component
          :is="item.icon"
          :size="20"
          :stroke-width="modelValue === item.value ? 2 : 1.6"
        />
        <span class="elastic-tab__label">{{ item.label }}</span>
      </button>
    </div>
  </GlassCard>
</template>

<style scoped>
.elastic-bar {
  width: min(360px, calc(100vw - 32px));
  height: 58px;
  padding: 5px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  pointer-events: auto;
}

.elastic-bar__track {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  height: 46px;
  border-radius: 999px;
}

.elastic-bar__pill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: 999px;
  background: var(--accent-soft);
  opacity: 1;
  pointer-events: none;
  will-change: transform, width;
}

.elastic-bar__pill.is-ready {
  transition:
    transform 420ms cubic-bezier(0.34, 1.4, 0.64, 1),
    width 360ms cubic-bezier(0.34, 1.4, 0.64, 1);
}

.elastic-bar__pill.is-moving {
  background: var(--accent-soft);
  animation: elastic-tab-stretch 420ms cubic-bezier(0.34, 1.4, 0.64, 1);
  transform-origin: center;
}

@keyframes elastic-tab-stretch {
  0% {
    scale: 1 1;
  }
  38% {
    scale: 1.12 1;
  }
  72% {
    scale: 0.97 1;
  }
  100% {
    scale: 1 1;
  }
}

.elastic-tab {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition:
    color 180ms ease-out,
    transform 420ms cubic-bezier(0.34, 1.4, 0.64, 1);
}

.elastic-tab:active {
  transform: scale(0.94);
}

.elastic-tab.is-active {
  color: var(--accent);
}

.elastic-tab__label {
  font-size: 12px;
  line-height: 1.2;
  font-weight: 500;
}

.elastic-tab.is-active .elastic-tab__label {
  font-weight: 600;
}
</style>
