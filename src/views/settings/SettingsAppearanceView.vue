<script setup lang="ts">
import { ref } from 'vue';
import { useUiStore } from '@/stores/ui';
import type { ProjectViewMode } from '@/stores/ui';

const ui = useUiStore();
const THEME_KEY = 'retrosyn-theme';
const REDUCE_KEY = 'retrosyn-reduced-motion';
const HAPTIC_KEY = 'retrosyn-haptics';

const theme = ref<'light' | 'dark' | 'system'>(
  (localStorage.getItem(THEME_KEY) as 'light' | 'dark' | 'system') || 'system'
);
const reducedMotion = ref(localStorage.getItem(REDUCE_KEY) === '1');
const haptics = ref(localStorage.getItem(HAPTIC_KEY) !== '0');
const message = ref('');

const themes = [
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' },
  { key: 'system', label: '跟随系统' }
] as const;

function applyTheme(): void {
  const next =
    theme.value === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme.value;
  document.documentElement.dataset.theme = next;
  document.documentElement.classList.toggle('dark', next === 'dark');
  localStorage.setItem(THEME_KEY, theme.value);
  message.value = '主题已更新';
}

function applyReduced(): void {
  document.documentElement.classList.toggle('reduce-motion', reducedMotion.value);
  localStorage.setItem(REDUCE_KEY, reducedMotion.value ? '1' : '0');
  message.value = '动效设置已更新';
}

function applyHaptics(): void {
  localStorage.setItem(HAPTIC_KEY, haptics.value ? '1' : '0');
  message.value = '触感反馈设置已更新';
}

const projectViews: Array<{ key: ProjectViewMode; label: string; hint: string }> = [
  { key: 'list', label: '紧凑列表', hint: '一行一项，左侧结构式、右侧操作' },
  { key: 'card', label: '结构式卡片', hint: '大图卡片，突出目标产物结构' }
];

function applyProjectView(mode: ProjectViewMode): void {
  ui.setProjectView(mode);
  message.value = '项目显示方式已更新';
}
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="t-14 fw-600">
        主题
      </div>
      <div class="tabs-bar">
        <button
          v-for="item in themes"
          :key="item.key"
          class="tab-btn"
          :class="{ 'is-active': theme === item.key }"
          type="button"
          @click="theme = item.key; applyTheme()"
        >
          {{ item.label }}
        </button>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        项目列表样式
      </div>
      <div class="tabs-bar">
        <button
          v-for="item in projectViews"
          :key="item.key"
          class="tab-btn"
          :class="{ 'is-active': ui.projectView === item.key }"
          type="button"
          @click="applyProjectView(item.key)"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="t-12 muted">
        {{ projectViews.find(item => item.key === ui.projectView)?.hint }}
      </div>
    </article>

    <article class="card stack-sm">
      <label class="row row--between">
        <div>
          <div class="t-14 fw-600">减少动效</div>
          <div class="t-12 muted">减弱页面滑动与弹性动画</div>
        </div>
        <input
          v-model="reducedMotion"
          type="checkbox"
          @change="applyReduced"
        >
      </label>
      <label class="row row--between">
        <div>
          <div class="t-14 fw-600">触感反馈</div>
          <div class="t-12 muted">Android 支持时提供轻微震动</div>
        </div>
        <input
          v-model="haptics"
          type="checkbox"
          @change="applyHaptics"
        >
      </label>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        预览
      </div>
      <div class="row row--wrap">
        <span class="chip chip--primary">主色标签</span>
        <span class="chip">普通标签</span>
        <button
          class="btn btn--primary btn--sm"
          type="button"
        >
          主按钮
        </button>
        <button
          class="btn btn--sm"
          type="button"
        >
          次按钮
        </button>
      </div>
    </article>

    <div
      v-if="message"
      class="success-text"
    >
      {{ message }}
    </div>
  </section>
</template>
