<script setup lang="ts">
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { ArrowLeft } from '@lucide/vue';

const props = defineProps<{
  title: string;
  subtitle?: string;
  to?: RouteLocationRaw;
}>();

const router = useRouter();

function goBack(): void {
  if (props.to) void router.push(props.to);
  else if (window.history.state?.back) router.back();
  else void router.push({ name: 'projects' });
}
</script>

<template>
  <header class="back-header">
    <button
      class="back-header__btn"
      type="button"
      aria-label="返回"
      @click="goBack"
    >
      <ArrowLeft :size="18" />
    </button>
    <div class="back-header__title">
      <h1>{{ title }}</h1>
      <div
        v-if="subtitle"
        class="caption"
      >
        {{ subtitle }}
      </div>
    </div>
    <div class="back-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.back-header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.back-header__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--rs-border);
  border-radius: 10px;
  background: var(--rs-surface-solid);
  color: var(--rs-text);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    border-color 0.14s ease,
    color 0.14s ease,
    transform 0.14s ease;
}

.back-header__btn:hover {
  border-color: var(--rs-primary);
  color: var(--rs-primary);
}

.back-header__btn:active {
  transform: scale(0.95);
}

.back-header__title {
  flex: 1;
  min-width: 120px;
}

.back-header__title h1 {
  margin: 0;
  font-size: var(--rs-font-heading);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.back-header__actions {
  display: flex;
  gap: 8px;
}
</style>
