<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import {
  ArrowLeft,
  Bell,
  FolderKanban,
  Moon,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Sun,
  UserRound,
  Wrench
} from '@lucide/vue';
import { useUiStore } from '@/stores/ui';
import { findTool } from '@/views/tools/toolList';

const route = useRoute();
const router = useRouter();
const ui = useUiStore();

const DESKTOP_QUERY = '(min-width: 1200px)';
const theme = ref<'dark' | 'light'>('light');
const activeTab = ref(String(route.meta.tab || 'projects'));
const moreOpen = ref(false);
const scrolled = ref(false);
const stretching = ref(false);
const isDesktop = ref(false);
const scrollRef = ref<HTMLElement | null>(null);
const transitionName = ref('');
let stretchTimer: ReturnType<typeof setTimeout> | undefined;
let mediaQuery: MediaQueryList | null = null;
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
  toolDetail: '工具',
  me: '我的',
  projectDetail: '项目详情',
  routeDetail: '路线详情',
  stepDetail: '步骤详情',
  experimentDetail: '实验详情',
  noteNew: '新建笔记',
  noteEdit: '编辑笔记',
  noteDetail: '笔记详情',
  stepMaterial: '物料设置',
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
const parentMap: Record<string, string> = {
  projectDetail: '项目',
  routeDetail: '项目详情',
  stepDetail: '路线详情',
  experimentDetail: '步骤详情',
  noteNew: '笔记',
  noteEdit: '笔记',
  noteDetail: '笔记',
  stepMaterial: '步骤详情',
  toolDetail: '工具',
  settingsServer: '我的',
  settingsCompute: '我的',
  settingsProvider: '我的',
  settingsLlm: '我的',
  settingsAppearance: '我的',
  settingsNotifications: '我的',
  settingsStorage: '我的',
  settingsAbout: '我的',
  search: '搜索',
  messages: '消息'
};
const pageTitle = computed(() => {
  if (route.name === 'toolDetail') {
    return findTool(String(route.params.toolKey || ''))?.name || '工具';
  }
  return titleMap[String(route.name)] || 'RetroSyn';
});
const parentTitle = computed(() => parentMap[String(route.name)] || '');

const plusLabel = computed(() => {
  const name = String(route.name || '');
  if (name === 'projectDetail') return '新建路线';
  if (name === 'routeDetail') return '添加步骤';
  if (name === 'notes') return '新建笔记';
  return '新建项目';
});
const canPlus = computed(() =>
  ['projects', 'notes', 'projectDetail', 'routeDetail'].includes(String(route.name))
);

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
    void router.push({ name: 'noteNew' });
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

function onEditTarget(): void {
  moreOpen.value = false;
  ui.openEditTarget();
}

function onDeleteProject(): void {
  moreOpen.value = false;
  ui.openDeleteProject();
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
  if (!isRootTab.value || moreOpen.value || isDesktop.value) return;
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

function onMediaChange(event: MediaQueryListEvent): void {
  isDesktop.value = event.matches;
  if (event.matches) moreOpen.value = false;
}

onMounted(() => {
  mediaQuery = window.matchMedia(DESKTOP_QUERY);
  isDesktop.value = mediaQuery.matches;
  mediaQuery.addEventListener?.('change', onMediaChange);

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

onUnmounted(() => {
  mediaQuery?.removeEventListener?.('change', onMediaChange);
  if (stretchTimer) clearTimeout(stretchTimer);
});
</script>

<template>
  <div
    class="app-shell"
    :class="{ 'is-desktop': isDesktop }"
  >
    <!-- 桌面端侧边导航（≥1200px） -->
    <aside
      class="sidebar"
      aria-label="侧边导航"
    >
      <div class="sidebar__brand">
        <div class="brand-mark">
          R
        </div>
        <div class="brand-text">
          <strong>RetroSyn</strong>
          <span>有机合成分析</span>
        </div>
      </div>

      <button
        v-if="!['noteNew', 'noteEdit', 'noteDetail'].includes(String(route.name))"
        class="sidebar__primary"
        type="button"
        @click="onPlus"
      >
        <Plus
          :size="18"
          :stroke-width="2"
        />
        <span>{{ plusLabel }}</span>
      </button>

      <nav class="sidebar__nav">
        <button
          v-for="tab in tabs"
          :key="tab.name"
          class="sidebar__item"
          :class="{ active: activeTab === tab.name }"
          type="button"
          :aria-current="activeTab === tab.name ? 'page' : undefined"
          @click="selectTab(tab.name)"
        >
          <component
            :is="tab.icon"
            :size="19"
            :stroke-width="activeTab === tab.name ? 2 : 1.6"
          />
          <span>{{ tab.label }}</span>
        </button>
      </nav>

      <div class="sidebar__divider" />

      <nav class="sidebar__nav sidebar__nav--secondary">
        <button
          class="sidebar__item"
          type="button"
          @click="go('search')"
        >
          <Search
            :size="18"
            :stroke-width="1.6"
          />
          <span>全局搜索</span>
        </button>
        <button
          class="sidebar__item"
          type="button"
          @click="go('messages')"
        >
          <Bell
            :size="18"
            :stroke-width="1.6"
          />
          <span>消息中心</span>
        </button>
      </nav>

      <div class="sidebar__footer">
        <button
          class="sidebar__item"
          type="button"
          @click="toggleTheme"
        >
          <component
            :is="theme === 'light' ? Moon : Sun"
            :size="18"
            :stroke-width="1.6"
          />
          <span>{{ theme === 'light' ? '深色模式' : '浅色模式' }}</span>
        </button>
        <button
          class="sidebar__user"
          type="button"
          @click="go('me')"
        >
          <span class="sidebar__avatar">R</span>
          <span class="sidebar__user-text">
            <strong>我的工作区</strong>
            <span>本地优先 · 离线可用</span>
          </span>
        </button>
      </div>
    </aside>

    <div class="shell-main">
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
            <div class="topbar-heading">
              <span
                v-if="parentTitle"
                class="topbar-breadcrumb"
              >{{ parentTitle }} /</span>
              <span class="t-16 fw-600 topbar-title">{{ pageTitle }}</span>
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
            :class="{ 'is-active': route.name === 'messages' }"
            type="button"
            aria-label="消息中心"
            @click="go('messages')"
          >
            <Bell
              :size="20"
              :stroke-width="1.6"
            />
          </button>
          <button
            v-if="canPlus"
            class="icon-btn icon-btn--accent"
            type="button"
            :aria-label="plusLabel"
            @click="onPlus"
          >
            <Plus
              :size="20"
              :stroke-width="1.8"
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
        <template v-if="route.name === 'projectDetail'">
          <button
            class="dropdown-item"
            type="button"
            role="menuitem"
            @click="onEditTarget"
          >
            <span class="dropdown-item-left">
              <Pencil
                :size="16"
                :stroke-width="1.6"
              />
              <span>编辑目标产物</span>
            </span>
          </button>
          <div class="dropdown-divider" />
          <button
            class="dropdown-item dropdown-item--danger"
            type="button"
            role="menuitem"
            @click="onDeleteProject"
          >
            <span class="dropdown-item-left">
              <Trash2
                :size="16"
                :stroke-width="1.6"
              />
              <span>删除项目</span>
            </span>
          </button>
          <div class="dropdown-divider" />
        </template>
        <button
          v-if="!isDesktop"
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
        :class="{ 'is-settings': String(route.name).startsWith('settings') }"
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
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
}

/* ============ 桌面侧边导航 ============ */
.sidebar {
  display: none;
}

.shell-main {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
}

.topbar {
  position: relative;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  min-height: calc(var(--topbar-h) + var(--safe-top));
  padding: var(--safe-top) var(--gutter) 0;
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

.topbar-heading {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.topbar-breadcrumb {
  display: none;
  color: var(--text-tertiary);
  font-size: 12px;
  white-space: nowrap;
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
  gap: 4px;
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
    color 0.15s ease,
    transform 0.1s ease;
}

.icon-btn:hover {
  background: var(--surface-subtle);
}

.icon-btn:active {
  transform: scale(0.94);
}

.icon-btn.is-active,
.icon-btn--accent {
  color: var(--accent);
}

.icon-btn--accent {
  background: var(--accent-soft);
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
  top: calc(var(--safe-top) + var(--topbar-h) + 4px);
  right: var(--gutter);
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

.dropdown-divider {
  height: 1px;
  margin: 4px 6px;
  background: var(--border);
}

.dropdown-item--danger {
  color: var(--danger);
}

.dropdown-item--danger:hover {
  background: var(--danger-soft);
}

.scroll-area {
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 16px var(--gutter) calc(var(--safe-bottom) + 92px);
  scroll-behavior: smooth;
  overscroll-behavior-y: contain;
}

/* ============ 手机 / 平板底部导航 ============ */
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

/* ============ 平板（768–1199px）：通栏底栏 + 更大边距 ============ */
@media (min-width: 768px) {
  .scroll-area {
    padding: 24px var(--gutter) calc(var(--safe-bottom) + 88px);
  }

  .bottom-nav-wrap {
    bottom: 0;
    background: var(--glass);
    border-top: 1px solid var(--border);
    backdrop-filter: blur(20px) saturate(150%);
    -webkit-backdrop-filter: blur(20px) saturate(150%);
  }

  .bottom-nav-wrap.hidden {
    transform: translateY(100%);
  }

  .bottom-nav {
    width: min(680px, 100%);
    height: 60px;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .nav-pill {
    top: 6px;
    bottom: 6px;
    height: auto;
    border-radius: 12px;
  }
}

/* ============ 桌面（≥1200px）：侧边导航，隐藏底栏 ============ */
@media (min-width: 1200px) {
  .sidebar {
    position: relative;
    z-index: 40;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 16px;
    width: var(--sidebar-w);
    height: 100dvh;
    padding: 20px 14px 16px;
    border-right: 1px solid var(--border);
    background: var(--surface);
  }

  .sidebar__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 8px 8px;
  }

  .brand-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    border-radius: 11px;
    background: var(--accent);
    color: var(--accent-contrast);
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.03em;
  }

  .brand-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  .brand-text strong {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  .brand-text span {
    color: var(--text-tertiary);
    font-size: 11px;
  }

  .sidebar__primary {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 14px;
    border: 0;
    border-radius: 11px;
    background: var(--accent);
    color: var(--accent-contrast);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: filter 0.14s ease;
  }

  .sidebar__primary:hover {
    filter: brightness(1.06);
  }

  .sidebar__nav {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .sidebar__item {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    min-height: 40px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--text-muted);
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      color 0.15s ease;
  }

  .sidebar__item:hover {
    background: var(--surface-subtle);
    color: var(--text);
  }

  .sidebar__item.active {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }

  .sidebar__divider {
    height: 1px;
    margin: 2px 8px;
    background: var(--border);
  }

  .sidebar__footer {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--border);
  }

  .sidebar__user {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface-subtle);
    color: var(--text);
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }

  .sidebar__user:hover {
    border-color: var(--border-strong);
  }

  .sidebar__avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    font-weight: 700;
  }

  .sidebar__user-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
  }

  .sidebar__user-text strong {
    font-size: 13px;
    font-weight: 600;
  }

  .sidebar__user-text span {
    color: var(--text-tertiary);
    font-size: 11px;
  }

  .topbar {
    min-height: var(--topbar-h);
  }

  .topbar-breadcrumb {
    display: inline;
  }

  .scroll-area {
    padding: 24px var(--gutter) 48px;
  }

  .bottom-nav-wrap {
    display: none;
  }
}

@media (orientation: landscape) and (max-height: 560px) {
  .topbar {
    min-height: calc(max(env(safe-area-inset-top, 0px), 8px) + 48px);
    padding-top: max(env(safe-area-inset-top, 0px), 8px);
  }

  .scroll-area {
    padding-top: 12px;
    padding-bottom: calc(var(--safe-bottom) + 76px);
  }
}
</style>
