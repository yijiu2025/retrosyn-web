<script setup lang="ts">
import { useRouter, type RouteLocationRaw } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';

const props = defineProps<{
  title: string;
  subtitle?: string;
  to?: RouteLocationRaw;
}>();

const router = useRouter();

function goBack(): void {
  if (props.to) void router.push(props.to);
  else router.back();
}
</script>

<template>
  <header class="back-header">
    <button
      class="btn btn--ghost btn--sm"
      type="button"
      aria-label="返回"
      @click="goBack"
    >
      <ChevronLeft :size="18" />
      返回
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
  gap: 8px;
  flex-wrap: wrap;
}

.back-header__title {
  flex: 1;
  min-width: 120px;
}

.back-header__title h1 {
  margin: 0;
  font-size: var(--rs-font-heading);
  font-weight: 600;
}

.back-header__actions {
  display: flex;
  gap: 8px;
}
</style>
