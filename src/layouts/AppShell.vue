<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { Bell, FolderKanban, NotebookPen, Search, UserRound, Wrench } from '@lucide/vue';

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
    <header class="app-shell__top">
      <div class="app-shell__brand">
        <span class="app-shell__logo">RS</span>
        <span class="app-shell__name">RetroSyn</span>
      </div>
      <div class="row">
        <RouterLink
          class="btn btn--ghost btn--sm"
          :to="{ name: 'search' }"
          aria-label="搜索"
        >
          <Search
            :size="18"
            :stroke-width="1.5"
          />
          <span class="app-shell__hide-sm">搜索</span>
        </RouterLink>
        <RouterLink
          class="btn btn--ghost btn--sm"
          :to="{ name: 'messages' }"
          aria-label="消息"
        >
          <Bell
            :size="18"
            :stroke-width="1.5"
          />
          <span class="app-shell__hide-sm">消息</span>
        </RouterLink>
      </div>
    </header>
    <main class="app-shell__content">
      <RouterView />
    </main>
    <nav
      class="app-shell__tabs"
      aria-label="主导航"
    >
      <button
        v-for="tab in tabs"
        :key="tab.name"
        class="app-shell__tab"
        :class="{ 'is-active': route.meta.tab === tab.name }"
        type="button"
        @click="go(tab.name)"
      >
        <component
          :is="tab.icon"
          :size="20"
          :stroke-width="1.5"
        />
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
  background: radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 45%)
    var(--rs-bg);
  color: var(--rs-text);
}

.app-shell__top {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--rs-border);
  background: var(--rs-surface);
  backdrop-filter: blur(20px) saturate(140%);
  -webkit-backdrop-filter: blur(20px) saturate(140%);
}

.app-shell__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.app-shell__logo {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: var(--rs-primary);
  color: #fff;
  font-size: 12px;
  letter-spacing: 0.5px;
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
  z-index: 10;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 8px 16px calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--rs-border);
  background: var(--rs-surface);
  backdrop-filter: blur(20px) saturate(140%);
  -webkit-backdrop-filter: blur(20px) saturate(140%);
}

.app-shell__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--rs-muted);
  font-size: 12px;
  cursor: pointer;
}

.app-shell__tab.is-active {
  color: var(--rs-primary);
  background: var(--rs-primary-soft);
}

@media (max-width: 420px) {
  .app-shell__hide-sm {
    display: none;
  }
}

@media (min-width: 768px) {
  .app-shell {
    display: grid;
    grid-template-columns: 200px 1fr;
    grid-template-rows: auto 1fr;
    padding-bottom: 0;
  }

  .app-shell__top {
    grid-column: 1 / -1;
    grid-row: 1;
  }

  .app-shell__tabs {
    position: static;
    grid-column: 1;
    grid-row: 2;
    display: flex;
    flex-direction: column;
    padding: 20px 12px;
    border-top: 0;
    border-right: 1px solid var(--rs-border);
  }

  .app-shell__tab {
    flex-direction: row;
    justify-content: flex-start;
    padding: 0 12px;
    font-size: 14px;
  }

  .app-shell__content {
    grid-column: 2;
    grid-row: 2;
    padding: 24px 32px;
  }
}
</style>
