<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import {
  ArrowLeft,
  Bell,
  FlaskConical,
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
import ElasticTabBar from '@/layouts/ElasticTabBar.vue';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const ui = useUiStore();

const theme = ref<'dark' | 'light'>('dark');
const activeTab = ref(String(route.meta.tab || 'projects'));
const moreOpen = ref(false);
const scrolled = ref(false);
const scrollRef = ref<HTMLElement | null>(null);
const transitionName = ref('');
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

const tabItems = tabs.map(tab => ({ value: tab.name, label: tab.label, icon: tab.icon }));
const tabOrder = tabs.map(tab => tab.name);
const isRootTab = computed(() => ['projects', 'notes', 'tools', 'me'].includes(String(route.name)));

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
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  applyTheme(saved === 'light' || saved === 'dark' ? saved : prefersDark ? 'dark' : 'light');
});
</script>

<template>
  <div class="app-shell">
    <div class="phone-frame">
      <aside class="side-nav">
        <div class="side-nav__brand">
          <span class="side-nav__mark">
            <FlaskConical
              :size="18"
              :stroke-width="2"
            />
          </span>
          <div
            class="stack-sm"
            style="gap: 0"
          >
            <strong>RetroSyn</strong>
            <span class="t-12 muted">有机合成工作台</span>
          </div>
        </div>
        <nav
          class="side-nav__menu"
          aria-label="桌面主导航"
        >
          <button
            v-for="tab in tabs"
            :key="tab.name"
            class="side-nav__item"
            :class="{ 'is-active': activeTab === tab.name }"
            type="button"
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
        <div class="side-nav__spacer" />
        <button
          class="side-nav__item"
          type="button"
          @click="toggleTheme"
        >
          <component
            :is="theme === 'dark' ? Sun : Moon"
            :size="18"
            :stroke-width="1.6"
          />
          <span>{{ theme === 'dark' ? '浅色模式' : '深色模式' }}</span>
        </button>
      </aside>

      <div class="frame-main">
        <header
          class="topbar"
          :class="{ scrolled }"
        >
          <div class="topbar-left">
            <template v-if="isRootTab">
              <div class="topbar-title">
                {{ pageTitle }}
              </div>
            </template>
            <template v-else>
              <button
                class="icon-btn"
                type="button"
                aria-label="返回"
                @click="goBack"
              >
                <ArrowLeft
                  :size="20"
                  :stroke-width="1.8"
                />
              </button>
              <div class="topbar-title topbar-title--sub">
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
              class="icon-btn icon-btn--primary"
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
          <ElasticTabBar
            :model-value="activeTab"
            :items="tabItems"
            @update:model-value="selectTab"
          />
        </div>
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
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg);
}

.side-nav {
  display: none;
}

.frame-main {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  height: 100%;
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
  gap: 12px;
  padding: calc(var(--safe-top) + 8px) 16px 10px;
  border-bottom: 1px solid transparent;
  background: var(--bg);
  transition: border-color 0.2s ease;
}

.topbar.scrolled {
  border-bottom-color: var(--border);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.topbar-title {
  overflow: hidden;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topbar-title--sub {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0;
}

.topbar-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.1s ease,
    color 0.15s ease;
}

.icon-btn:hover {
  background: var(--surface-subtle);
}

.icon-btn:active {
  transform: scale(0.94);
}

.icon-btn.is-active {
  border-color: transparent;
  background: var(--accent-soft);
  color: var(--accent);
  box-shadow: none;
}

.icon-btn--primary {
  border-color: transparent;
  background: var(--accent);
  color: var(--accent-contrast);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
}

.icon-btn--primary:hover {
  background: var(--accent);
  filter: brightness(1.05);
}

.dropdown-backdrop {
  position: absolute;
  inset: 0;
  z-index: 55;
}

.dropdown-menu {
  position: absolute;
  top: calc(var(--safe-top) + 58px);
  right: 16px;
  z-index: 60;
  width: 224px;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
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
  padding: calc(var(--safe-top) + 64px) 16px calc(var(--safe-bottom) + 72px);
  scroll-behavior: smooth;
}

.bottom-nav-wrap {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 35;
  padding: 4px 8px calc(4px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border);
  background: var(--surface);
  transition:
    transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.2s ease;
}

.bottom-nav-wrap.hidden {
  opacity: 0;
  transform: translateY(100%);
  pointer-events: none;
}

@media (orientation: landscape) and (max-height: 560px) and (max-width: 1023px) {
  .topbar {
    padding: calc(env(safe-area-inset-top, 0px) + 6px) 20px 6px;
  }

  .topbar-title {
    font-size: 18px;
  }

  .scroll-area {
    padding: calc(env(safe-area-inset-top, 0px) + 54px) 20px calc(env(safe-area-inset-bottom, 0px) + 68px);
  }

  .bottom-nav-wrap {
    padding-top: 2px;
    padding-bottom: calc(2px + env(safe-area-inset-bottom, 0px));
  }
}

@media (min-width: 1024px) {
  .app-shell {
    background: var(--bg);
  }

  .phone-frame {
    display: grid;
    grid-template-columns: 224px minmax(0, 1fr);
    max-width: 1440px;
    margin: 0 auto;
    border-right: 1px solid var(--border);
    border-left: 1px solid var(--border);
  }

  .side-nav {
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 24px 12px;
    border-right: 1px solid var(--border);
    background: var(--surface);
  }

  .side-nav__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 8px;
  }

  .side-nav__mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 12px;
    background: var(--accent);
    color: var(--accent-contrast);
  }

  .side-nav__menu {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .side-nav__item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 12px;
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

  .side-nav__item:hover {
    background: var(--surface-subtle);
    color: var(--text);
  }

  .side-nav__item.is-active {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }

  .side-nav__spacer {
    flex: 1;
  }

  .topbar {
    padding: 24px 32px 12px;
  }

  .topbar-title {
    font-size: 26px;
  }

  .topbar-title--sub {
    font-size: 18px;
  }

  .scroll-area {
    padding: 88px 32px 40px;
  }

  .page {
    max-width: 1080px;
    margin: 0 auto;
  }

  .bottom-nav-wrap {
    display: none;
  }
}
</style>
