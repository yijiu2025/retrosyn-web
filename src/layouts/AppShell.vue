<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import {
  ArrowLeft,
  Bell,
  FolderKanban,
  Moon,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Search,
  Sun,
  UserRound,
  Wrench
} from '@lucide/vue';
import { GlassCard, GlassTabBar, type GlassTabBarItem } from '@thegw/liquidglass-vue';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const ui = useUiStore();

const theme = ref<'dark' | 'light'>('dark');
const activeTab = ref(String(route.meta.tab || 'projects'));
const moreOpen = ref(false);

const tabs = [
  { name: 'projects', label: '项目', icon: FolderKanban },
  { name: 'notes', label: '笔记', icon: NotebookPen },
  { name: 'tools', label: '工具', icon: Wrench },
  { name: 'me', label: '我的', icon: UserRound }
];

const tabItems: GlassTabBarItem[] = tabs.map(tab => ({ value: tab.name, label: tab.label }));

const tabIcons: Record<string, typeof FolderKanban> = {
  projects: FolderKanban,
  notes: NotebookPen,
  tools: Wrench,
  me: UserRound
};

watch(
  () => route.meta.tab,
  tab => {
    if (typeof tab === 'string' && tab) activeTab.value = tab;
  }
);

watch(
  () => route.fullPath,
  () => {
    moreOpen.value = false;
  }
);

function go(name: string): void {
  moreOpen.value = false;
  void router.push({ name });
}

function goBack(): void {
  moreOpen.value = false;
  if (window.history.state?.back) {
    router.back();
    return;
  }
  void router.push({ name: 'projects' });
}

function onPlus(): void {
  moreOpen.value = false;
  if (activeTab.value === 'notes') {
    ui.openNewNote();
    return;
  }
  if (activeTab.value === 'projects') {
    ui.openNewProject();
    return;
  }
  void router.push({ name: 'projects', query: { new: '1' } });
}

function selectTab(value: string | null): void {
  if (!value || value === activeTab.value) return;
  const target = tabs.find(tab => tab.name === value);
  if (!target) return;
  // 先切换本地选中态，避免等待路由懒加载造成点击延迟感
  activeTab.value = target.name;
  void router.push({ name: target.name });
}

function applyTheme(next: 'dark' | 'light'): void {
  theme.value = next;
  document.documentElement.dataset.theme = next;
}

function toggleTheme(): void {
  const next = theme.value === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try {
    localStorage.setItem('retrosyn-theme', next);
  } catch {
    // 隐私模式禁用 localStorage 时忽略
  }
}

onMounted(() => {
  let saved: string | null;
  try {
    saved = localStorage.getItem('retrosyn-theme');
  } catch {
    saved = null;
  }
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  applyTheme(saved === 'light' || saved === 'dark' ? saved : prefersDark ? 'dark' : 'light');
});
</script>

<template>
  <div
    class="app-shell"
    :class="`is-${theme}`"
  >
    <div
      class="app-shell__ambient"
      aria-hidden="true"
    >
      <span class="ambient-blob ambient-blob--a" />
      <span class="ambient-blob ambient-blob--b" />
      <span class="ambient-blob ambient-blob--c" />
    </div>

    <div class="app-shell__frame">
      <aside class="app-shell__aside">
        <GlassCard class="app-shell__sidebar">
          <div class="app-shell__sidebar-inner">
            <div class="app-shell__brand">
              <span class="app-shell__mark">RS</span>
              <span>RetroSyn</span>
            </div>

            <nav
              class="app-shell__nav"
              aria-label="主导航"
            >
              <button
                v-for="tab in tabs"
                :key="tab.name"
                class="app-shell__nav-item"
                :class="{ 'is-active': activeTab === tab.name }"
                type="button"
                @click="selectTab(tab.name)"
              >
                <component
                  :is="tab.icon"
                  :size="20"
                  :stroke-width="1.5"
                />
                <span>{{ tab.label }}</span>
              </button>
            </nav>

            <div class="app-shell__sidebar-spacer" />

            <button
              class="app-shell__theme-row"
              type="button"
              :aria-label="theme === 'dark' ? '切换浅色模式' : '切换深色模式'"
              @click="toggleTheme"
            >
              <component
                :is="theme === 'dark' ? Sun : Moon"
                :size="18"
                :stroke-width="1.5"
              />
              <span>{{ theme === 'dark' ? '浅色模式' : '深色模式' }}</span>
            </button>
          </div>
        </GlassCard>
      </aside>

      <div class="app-shell__main-col">
        <header class="app-shell__top">
          <button
            class="shell-icon-btn shell-icon-btn--back"
            type="button"
            aria-label="返回"
            @click="goBack"
          >
            <ArrowLeft
              :size="20"
              :stroke-width="1.8"
            />
          </button>
          <div class="app-shell__top-actions">
            <button
              class="shell-icon-btn"
              type="button"
              aria-label="搜索"
              @click="go('search')"
            >
              <Search
                :size="20"
                :stroke-width="1.5"
              />
            </button>
            <button
              class="shell-icon-btn shell-icon-btn--primary"
              type="button"
              aria-label="新建"
              @click="onPlus"
            >
              <Plus
                :size="20"
                :stroke-width="1.5"
              />
            </button>
            <button
              class="shell-icon-btn"
              type="button"
              aria-label="更多"
              :aria-expanded="moreOpen"
              @click="moreOpen = !moreOpen"
            >
              <MoreHorizontal
                :size="20"
                :stroke-width="1.5"
              />
            </button>
          </div>

          <div
            v-if="moreOpen"
            class="shell-more-backdrop"
            @click="moreOpen = false"
          />
          <div
            v-if="moreOpen"
            class="shell-more-menu"
            role="menu"
          >
            <button
              class="shell-more-item"
              type="button"
              role="menuitem"
              @click="go('messages')"
            >
              <Bell
                :size="16"
                :stroke-width="1.5"
              />
              <span>消息</span>
            </button>
            <button
              class="shell-more-item"
              type="button"
              role="menuitem"
              @click="toggleTheme(); moreOpen = false"
            >
              <component
                :is="theme === 'dark' ? Sun : Moon"
                :size="16"
                :stroke-width="1.5"
              />
              <span>{{ theme === 'dark' ? '浅色模式' : '深色模式' }}</span>
            </button>
            <button
              class="shell-more-item"
              type="button"
              role="menuitem"
              @click="go('me')"
            >
              <UserRound
                :size="16"
                :stroke-width="1.5"
              />
              <span>我的</span>
            </button>
          </div>
        </header>

        <main class="app-shell__content">
          <RouterView v-slot="{ Component }">
            <KeepAlive>
              <component :is="Component" />
            </KeepAlive>
          </RouterView>
        </main>
      </div>
    </div>

    <nav
      class="app-shell__mobile-nav"
      aria-label="底部导航"
    >
      <GlassTabBar
        :model-value="activeTab"
        :items="tabItems"
        mode="both"
        :blur="6"
        :collapse-on-scroll="false"
        inline
        label="主导航"
        @update:model-value="selectTab"
      >
        <template #icon="{ item, active }">
          <component
            :is="tabIcons[item.value]"
            :size="20"
            :stroke-width="active ? 2 : 1.5"
          />
        </template>
      </GlassTabBar>
    </nav>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  min-height: 100dvh;
  background: var(--rs-bg);
  color: var(--rs-text);
  overflow-x: hidden;
}

.app-shell__ambient {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

.ambient-blob {
  position: absolute;
  border-radius: 999px;
  filter: blur(90px);
  opacity: 0.5;
}

.ambient-blob--a {
  top: -180px;
  left: 6%;
  width: 440px;
  height: 440px;
  background: #4f8bff;
}

.ambient-blob--b {
  top: 18%;
  right: 0;
  width: 380px;
  height: 380px;
  background: #a66bff;
}

.ambient-blob--c {
  bottom: -160px;
  left: 36%;
  width: 360px;
  height: 360px;
  background: #22d3ee;
  opacity: 0.32;
}

.app-shell.is-light .ambient-blob {
  opacity: 0.22;
}

.app-shell__frame {
  position: relative;
  z-index: 1;
  min-height: 100dvh;
  padding: 0 12px calc(76px + env(safe-area-inset-bottom));
}

.app-shell__aside {
  display: none;
}

.app-shell__main-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1120px;
  margin: 0 auto;
}

.app-shell__top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: max(env(safe-area-inset-top, 0px), 24px);
}

.app-shell__top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.app-shell__mobile-brand,
.app-shell__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--rs-font-body);
  font-weight: 600;
}

.app-shell__mark {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: var(--rs-primary);
  color: #fff;
  font-size: var(--rs-font-caption);
  font-weight: 600;
  letter-spacing: 0.5px;
}

.shell-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--rs-border);
  border-radius: 999px;
  background: var(--rs-surface-solid);
  color: var(--rs-text);
  cursor: pointer;
  transition:
    background-color 140ms ease-out,
    border-color 140ms ease-out,
    color 140ms ease-out,
    transform 140ms ease-out;
}

.shell-icon-btn:hover {
  border-color: var(--rs-primary);
  color: var(--rs-primary);
}

.shell-icon-btn:active {
  transform: scale(0.94);
}

.shell-icon-btn--primary {
  border-color: transparent;
  background: var(--rs-primary);
  color: #ffffff;
}

.shell-icon-btn--primary:hover {
  border-color: transparent;
  background: var(--rs-primary);
  color: #ffffff;
  opacity: 0.9;
}

.shell-icon-btn--back {
  margin-top: 4px;
}

.shell-more-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1;
}

.shell-more-menu {
  position: absolute;
  top: calc(100% + 2px);
  right: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 152px;
  padding: 6px;
  border: 1px solid var(--rs-border);
  border-radius: 14px;
  background: var(--rs-surface-solid);
  box-shadow: var(--rs-shadow);
}

.shell-more-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font-size: var(--rs-font-body);
  text-align: left;
  cursor: pointer;
}

.shell-more-item:hover {
  background: var(--rs-surface-2);
}

.app-shell__content {
  min-width: 0;
}

.app-shell__mobile-nav {
  position: fixed;
  right: 0;
  bottom: calc(10px + env(safe-area-inset-bottom));
  left: 0;
  z-index: 10;
  width: min(360px, calc(100vw - 32px));
  margin: 0 auto;
  border-radius: 24px;
}

.app-shell__sidebar {
  border-radius: 20px;
}

.app-shell__sidebar-inner {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-height: calc(100dvh - 48px);
  padding: 16px 12px;
}

.app-shell__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.app-shell__nav-item,
.app-shell__theme-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font-size: var(--rs-font-body);
  text-align: left;
  opacity: 0.72;
  cursor: pointer;
  transition:
    background-color 160ms ease-out,
    opacity 160ms ease-out,
    border-color 160ms ease-out;
}

.app-shell__nav-item:hover,
.app-shell__theme-row:hover {
  background: var(--rs-surface-2);
  opacity: 0.96;
}

.app-shell__nav-item.is-active {
  border-color: var(--rs-border);
  background: var(--rs-surface-2);
  opacity: 1;
}

.app-shell__sidebar-spacer {
  flex: 1;
}

.app-shell__theme-row {
  opacity: 0.6;
  font-size: var(--rs-font-caption);
}

.app-shell__mobile-brand {
  padding-left: 4px;
}

.app-shell__top-theme {
  display: none;
}

@media (min-width: 1024px) {
  .app-shell__frame {
    display: grid;
    grid-template-columns: 224px minmax(0, 1fr);
    gap: 20px;
    max-width: 1480px;
    margin: 0 auto;
    padding: 24px;
  }

  .app-shell__aside {
    display: block;
    position: sticky;
    top: 24px;
    align-self: start;
    height: calc(100dvh - 48px);
  }

  .app-shell__sidebar,
  .app-shell__sidebar-inner {
    height: 100%;
  }

  .app-shell__top {
    top: 24px;
    padding-top: 0;
  }

  .app-shell__top-actions {
    padding: 0;
  }

  .app-shell__mobile-nav {
    display: none;
  }
}
</style>
