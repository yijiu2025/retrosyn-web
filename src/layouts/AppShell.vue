<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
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
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const ui = useUiStore();

const theme = ref<'dark' | 'light'>('light');
const activeTab = ref(String(route.meta.tab || 'projects'));
const moreOpen = ref(false);
const scrolled = ref(false);
const stretching = ref(false);
const scrollRef = ref<HTMLElement | null>(null);
const transitionName = ref('');
let stretchTimer: ReturnType<typeof setTimeout> | undefined;
let touchStartX = 0;
let touchStartY = 0;
let touchTracking = false;
let touchAxis: 'x' | 'y' | null = null;

const tabs = [
  { name: 'projects', label: '项目', icon: FolderKanban },
  { name: 'notes', label: '笔记', icon: NotebookPen },
  { name: 'tools', label: '工具', icon: Wrench },
  { name: 'me', label: '我的', icon: UserRound }
];
const tabOrder = tabs.map(tab => tab.name);
const activeIndex = computed(() => Math.max(0, tabOrder.indexOf(activeTab.value)));
const pillStyle = computed(() => ({
  transform: `translateX(${activeIndex.value * 100}%) scaleX(${stretching.value ? 1.12 : 1})`
}));
const isRootTab = computed(() => tabOrder.includes(String(route.name)));

const titleMap: Record<string, string> = {
  projects: '项目',
  notes: '笔记',
  tools: '工具',
  me: '我的',
  projectDetail: '项目详情',
  routeDetail: '路线详情',
  stepDetail: '步骤详情',
  experimentDetail: '实验详情',
  search: '全局搜索',
  messages: '消息中心',
  settingsServer: '服务器与同步',
  settingsCompute: '推理服务',
  settingsProvider: '我的算力节点',
  settingsLlm: 'LLM 配置',
  settingsAppearance: '外观与交互',
  settingsNotifications: '通知',
  settingsStorage: '存储与离线数据',
  settingsAbout: '关于与帮助'
};
const pageTitle = computed(() => titleMap[String(route.name)] || 'RetroSyn');

const plusLabel = computed(() => {
  const name = String(route.name || '');
  if (name === 'projectDetail') return '新建路线';
  if (name === 'routeDetail') return '添加步骤';
  if (name === 'notes') return '新建笔记';
  return '新建项目';
});

watch(
  () => route.meta.tab,
  tab => {
    if (typeof tab === 'string' && tab) activeTab.value = tab;
  }
);

watch(
  () => route.fullPath,
  async () => {
    moreOpen.value = false;
    if (!isRootTab.value) transitionName.value = '';
    await nextTick();
    if (scrollRef.value) scrollRef.value.scrollTop = 0;
    scrolled.value = false;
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
  const name = String(route.name || '');
  if (name === 'notes') {
    ui.openNewNote();
    return;
  }
  if (name === 'projects') {
    ui.openNewProject();
    return;
  }
  if (name === 'projectDetail') {
    ui.openNewRoute();
    return;
  }
  if (name === 'routeDetail') {
    ui.openNewStep();
    return;
  }
  void router.push({ name: 'projects', query: { new: '1' } });
}

function directionFor(value: string): string {
  const from = tabOrder.indexOf(activeTab.value);
  const to = tabOrder.indexOf(value);
  if (from < 0 || to < 0 || from === to) return '';
  return to > from ? 'slide-left' : 'slide-right';
}

function selectTab(value: string | null): void {
  if (!value) return;
  const target = tabs.find(tab => tab.name === value);
  if (!target) return;
  if (value === activeTab.value && isRootTab.value) return;
  transitionName.value = isRootTab.value ? directionFor(target.name) : '';
  activeTab.value = target.name;
  stretching.value = true;
  if (stretchTimer) clearTimeout(stretchTimer);
  stretchTimer = setTimeout(() => {
    stretching.value = false;
  }, 150);
  void router.push({ name: target.name });
}

function onTouchStart(event: TouchEvent): void {
  if (!isRootTab.value || moreOpen.value) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, .table-wrap, .tabs, .chips-row, .filter-layer, .sheet-backdrop')) {
    return;
  }
  const touch = event.touches[0];
  if (!touch) return;
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  touchTracking = true;
  touchAxis = null;
}

function onTouchMove(event: TouchEvent): void {
  if (!touchTracking) return;
  const touch = event.touches[0];
  if (!touch) return;
  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;
  if (touchAxis === null) {
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      touchAxis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    }
  }
  if (touchAxis !== 'x') return;
  if (event.cancelable) event.preventDefault();
  const pull = Math.max(-72, Math.min(72, dx * 0.28));
  if (scrollRef.value) scrollRef.value.style.transform = `translateX(${pull}px)`;
}

function onTouchEnd(event: TouchEvent): void {
  if (!touchTracking) return;
  touchTracking = false;
  const touch = event.changedTouches[0];
  const dx = touch ? touch.clientX - touchStartX : 0;
  const dy = touch ? touch.clientY - touchStartY : 0;
  if (scrollRef.value) {
    scrollRef.value.style.transition = 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)';
    scrollRef.value.style.transform = '';
    setTimeout(() => {
      if (scrollRef.value) scrollRef.value.style.transition = '';
    }, 220);
  }
  if (touchAxis === 'x' && Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    const index = tabOrder.indexOf(activeTab.value);
    const nextIndex = dx < 0 ? index + 1 : index - 1;
    const next = tabOrder[nextIndex];
    if (next) selectTab(next);
  }
  touchAxis = null;
}

function onScroll(): void {
  scrolled.value = (scrollRef.value?.scrollTop || 0) > 8;
}

function applyTheme(next: 'dark' | 'light'): void {
  theme.value = next;
  document.documentElement.dataset.theme = next;
  document.documentElement.classList.toggle('dark', next === 'dark');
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
    document.documentElement.classList.toggle(
      'reduce-motion',
      localStorage.getItem('retrosyn-reduced-motion') === '1'
    );
  } catch {
    saved = null;
  }
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  applyTheme(saved === 'light' || saved === 'dark' ? saved : prefersDark ? 'dark' : 'light');
});
</script>

<template>
  <div class="app-shell">
    <div class="phone-frame">
      <header
        class="topbar"
        :class="{ scrolled }"
      >
        <div class="topbar-left">
          <template v-if="isRootTab">
            <div class="t-22 fw-600 topbar-title">
              {{ pageTitle }}
            </div>
          </template>
          <template v-else>
            <button
              class="icon-btn glass-circle"
              type="button"
              aria-label="返回"
              @click="goBack"
            >
              <ArrowLeft
                :size="20"
                :stroke-width="1.6"
              />
            </button>
            <div class="t-16 fw-600 topbar-title">
              {{ pageTitle }}
            </div>
          </template>
        </div>

        <div class="topbar-actions">
          <button
            class="icon-btn"
            :class="{ 'is-active': route.name === 'search' }"
            type="button"
            aria-label="搜索"
            @click="go('search')"
          >
            <Search
              :size="20"
              :stroke-width="1.6"
            />
          </button>
          <button
            class="icon-btn"
            type="button"
            :aria-label="plusLabel"
            @click="onPlus"
          >
            <Plus
              :size="20"
              :stroke-width="1.6"
            />
          </button>
          <button
            class="icon-btn"
            :class="{ 'is-active': moreOpen }"
            type="button"
            aria-label="更多"
            :aria-expanded="moreOpen"
            @click="moreOpen = !moreOpen"
          >
            <MoreHorizontal
              :size="20"
              :stroke-width="1.6"
            />
          </button>
        </div>
      </header>

      <div
        v-if="moreOpen"
        class="dropdown-backdrop"
        @click="moreOpen = false"
      />
      <div
        class="dropdown-menu"
        :class="{ open: moreOpen }"
        role="menu"
      >
        <button
          class="dropdown-item"
          type="button"
          role="menuitem"
          @click="go('messages')"
        >
          <span class="dropdown-item-left">
            <Bell
              :size="16"
              :stroke-width="1.6"
            />
            <span>消息中心</span>
          </span>
        </button>
        <button
          class="dropdown-item"
          type="button"
          role="menuitem"
          @click="toggleTheme(); moreOpen = false"
        >
          <span class="dropdown-item-left">
            <component
              :is="theme === 'light' ? Moon : Sun"
              :size="16"
              :stroke-width="1.6"
            />
            <span>{{ theme === 'light' ? '切换深色模式' : '切换浅色模式' }}</span>
          </span>
        </button>
        <button
          class="dropdown-item"
          type="button"
          role="menuitem"
          @click="go('me')"
        >
          <span class="dropdown-item-left">
            <UserRound
              :size="16"
              :stroke-width="1.6"
            />
            <span>我的与设置</span>
          </span>
        </button>
      </div>

      <main
        ref="scrollRef"
        class="scroll-area"
        @scroll.passive="onScroll"
        @touchstart.passive="onTouchStart"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
        @touchcancel="onTouchEnd"
      >
        <div class="page-viewport">
          <RouterView v-slot="{ Component, route: currentRoute }">
            <Transition :name="transitionName">
              <KeepAlive :include="['ProjectsHomeView', 'NotesListView', 'ToolsHomeView', 'ProfileView']">
                <component
                  :is="Component"
                  :key="currentRoute.name"
                />
              </KeepAlive>
            </Transition>
          </RouterView>
        </div>
      </main>

      <div
        class="bottom-nav-wrap"
        :class="{ hidden: !isRootTab }"
      >
        <nav
          class="bottom-nav"
          aria-label="主导航"
        >
          <div
            class="nav-pill"
            :style="pillStyle"
          />
          <button
            v-for="tab in tabs"
            :key="tab.name"
            class="nav-tab"
            :class="{ active: activeTab === tab.name }"
            type="button"
            :aria-label="tab.label"
            @click="selectTab(tab.name)"
          >
            <component
              :is="tab.icon"
              :size="20"
              :stroke-width="activeTab === tab.name ? 2 : 1.6"
            />
            <span>{{ tab.label }}</span>
          </button>
        </nav>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100dvh;
  background: var(--bg);
}

.phone-frame {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  max-width: 412px;
  overflow: hidden;
  background: var(--bg);
}

.topbar {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--safe-top) 16px 12px;
  border-bottom: 1px solid transparent;
  background: var(--glass);
  backdrop-filter: blur(22px) saturate(160%);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.topbar.scrolled {
  border-bottom-color: var(--border);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.topbar-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topbar-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.1s ease;
}

.icon-btn:hover {
  background: var(--surface-subtle);
}

.icon-btn:active {
  transform: scale(0.94);
}

.icon-btn.is-active {
  color: var(--accent);
}

.icon-btn.glass-circle {
  border-color: var(--border);
  background: var(--glass-strong);
  box-shadow: var(--shadow-sm);
}

.dropdown-backdrop {
  position: absolute;
  inset: 0;
  z-index: 55;
}

.dropdown-menu {
  position: absolute;
  top: calc(var(--safe-top) + 52px);
  right: 16px;
  z-index: 60;
  width: 224px;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: 16px;
  background: var(--glass-strong);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(24px) saturate(170%);
  -webkit-backdrop-filter: blur(24px) saturate(170%);
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
  pointer-events: none;
  transition:
    opacity 0.16s ease,
    transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.dropdown-menu.open {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

.dropdown-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.dropdown-item:hover {
  background: var(--surface-subtle);
}

.dropdown-item-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scroll-area {
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
  padding: calc(var(--safe-top) + 64px) 16px calc(var(--safe-bottom) + 92px);
  scroll-behavior: smooth;
}

.bottom-nav-wrap {
  position: absolute;
  right: 0;
  bottom: var(--safe-bottom);
  left: 0;
  z-index: 35;
  display: flex;
  justify-content: center;
  pointer-events: none;
  transition:
    transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.2s ease;
}

.bottom-nav-wrap.hidden {
  opacity: 0;
  transform: translateY(20px);
  pointer-events: none;
}

.bottom-nav {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  width: min(360px, calc(100% - 32px));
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

.nav-pill {
  position: absolute;
  top: 5px;
  left: 5px;
  width: calc((100% - 10px) / 4);
  height: calc(100% - 10px);
  border-radius: 999px;
  background: var(--accent-soft);
  transition: transform 0.42s cubic-bezier(0.34, 1.4, 0.64, 1);
  pointer-events: none;
}

.nav-tab {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: color 0.18s ease;
}

.nav-tab.active {
  color: var(--accent);
  font-weight: 600;
}

@media (min-width: 500px) {
  .app-shell {
    background:
      radial-gradient(circle at 20% 10%, rgba(37, 99, 235, 0.06), transparent 45%),
      var(--bg);
  }

  .phone-frame {
    height: min(860px, calc(100dvh - 32px));
    border: 1px solid var(--border-strong);
    border-radius: 32px;
    box-shadow: var(--shadow-md);
  }
}

@media (orientation: landscape) and (max-height: 560px) {
  .phone-frame {
    max-width: none;
    border-radius: 0;
    border: 0;
    box-shadow: none;
    height: 100dvh;
  }
}
</style>
