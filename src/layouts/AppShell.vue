<script setup lang="ts">
import { RouterView, useRoute, useRouter } from 'vue-router';
import { FolderKanban, NotebookPen, Wrench, UserRound } from '@lucide/vue';

const route = useRoute();
const router = useRouter();

const tabs = [
  { name: 'projects', label: '项目', icon: FolderKanban },
  { name: 'notes', label: '笔记', icon: NotebookPen },
  { name: 'tools', label: '工具', icon: Wrench },
  { name: 'me', label: '我的', icon: UserRound }
];

function go(name: string): void {
  void router.push({ name });
}
</script>

<template>
  <div class="app-shell">
    <main class="app-shell__content">
      <RouterView />
    </main>
    <nav class="app-shell__tabs" aria-label="主导航">
      <button
        v-for="tab in tabs"
        :key="tab.name"
        class="app-shell__tab"
        :class="{ 'is-active': route.name === tab.name }"
        type="button"
        @click="go(tab.name)"
      >
        <component :is="tab.icon" :size="20" :stroke-width="1.5" />
        <span>{{ tab.label }}</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  padding-bottom: calc(64px + env(safe-area-inset-bottom));
  background: var(--rs-bg);
  color: var(--rs-text);
}

.app-shell__content {
  flex: 1;
  padding: 16px;
}

.app-shell__tabs {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 8px 16px calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--rs-border);
  background: var(--rs-surface);
}

.app-shell__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  border: 0;
  background: transparent;
  color: var(--rs-muted);
  font-size: 12px;
  cursor: pointer;
}

.app-shell__tab.is-active {
  color: var(--rs-primary);
}

@media (min-width: 768px) {
  .app-shell {
    display: grid;
    grid-template-columns: 200px 1fr;
    padding-bottom: 0;
  }

  .app-shell__tabs {
    position: static;
    grid-column: 1;
    grid-row: 1;
    display: flex;
    flex-direction: column;
    padding: 24px 16px;
    border-top: 0;
    border-right: 1px solid var(--rs-border);
  }

  .app-shell__tab {
    flex-direction: row;
    justify-content: flex-start;
    padding: 0 12px;
    border-radius: 8px;
    font-size: 14px;
  }

  .app-shell__tab.is-active {
    background: var(--rs-surface-2);
  }

  .app-shell__content {
    grid-column: 2;
    grid-row: 1;
    padding: 24px 32px;
  }
}
</style>
