<script setup lang="ts">
import { ref } from 'vue';
import {
  Bell,
  FolderKanban,
  Moon,
  NotebookPen,
  Plus,
  Search,
  Sun,
  UserRound,
  Wrench
} from '@lucide/vue';
import { GlassButton, GlassCard, GlassTabBar, type GlassTabBarItem } from '@thegw/liquidglass-vue';

const theme = ref<'dark' | 'light'>('dark');
const activeTab = ref('projects');
const activeDesktop = ref('projects');

const tabItems: GlassTabBarItem[] = [
  { value: 'projects', label: '项目' },
  { value: 'notes', label: '笔记' },
  { value: 'tools', label: '工具' },
  { value: 'me', label: '我的' }
];

const tabIcons: Record<string, typeof FolderKanban> = {
  projects: FolderKanban,
  notes: NotebookPen,
  tools: Wrench,
  me: UserRound
};

const desktopNav = [
  { value: 'projects', label: '项目', icon: FolderKanban },
  { value: 'notes', label: '笔记', icon: NotebookPen },
  { value: 'tools', label: '工具', icon: Wrench },
  { value: 'me', label: '我的', icon: UserRound }
];
</script>

<template>
  <div
    class="design-board"
    :class="theme === 'dark' ? 'is-dark' : 'is-light'"
  >
    <div class="ambient ambient--a" />
    <div class="ambient ambient--b" />
    <div class="ambient ambient--c" />

    <header class="design-toolbar">
      <div class="row">
        <span class="design-mark">RS</span>
        <strong>RetroSyn</strong>
        <span class="design-tag">FRAME</span>
      </div>
      <GlassButton
        size="sm"
        @click="theme = theme === 'dark' ? 'light' : 'dark'"
      >
        <template #icon>
          <Sun
            v-if="theme === 'dark'"
            :size="16"
            :stroke-width="1.5"
          />
          <Moon
            v-else
            :size="16"
            :stroke-width="1.5"
          />
        </template>
        {{ theme === 'dark' ? '浅色' : '深色' }}
      </GlassButton>
    </header>

    <main class="design-grid">
      <!-- 手机框架：无业务内容 -->
      <section class="frame-column">
        <div class="frame-label">
          <span>Mobile</span>
          <span>390 × 844</span>
        </div>
        <div class="phone">
          <div class="phone__screen">
            <div class="phone__status">
              <span class="skeleton skeleton--time" />
              <span class="phone__island" />
              <span class="phone__status-icons">
                <span class="skeleton skeleton--signal" />
                <span class="skeleton skeleton--battery" />
              </span>
            </div>

            <header class="phone__top">
              <GlassCard class="phone__glassbar">
                <div class="phone__bar-inner">
                  <div class="row">
                    <span class="brand-mark">RS</span>
                    <span class="phone__title">RetroSyn</span>
                  </div>
                  <div class="row">
                    <GlassButton
                      size="sm"
                      aria-label="搜索"
                    >
                      <template #icon>
                        <Search
                          :size="18"
                          :stroke-width="1.5"
                        />
                      </template>
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      aria-label="消息"
                    >
                      <template #icon>
                        <Bell
                          :size="18"
                          :stroke-width="1.5"
                        />
                      </template>
                    </GlassButton>
                  </div>
                </div>
              </GlassCard>
            </header>

            <div class="phone__body">
              <GlassCard class="phone__stage">
                <div class="skeleton-layout">
                  <div class="row row--between">
                    <span class="skeleton skeleton--title" />
                    <span class="skeleton skeleton--pill" />
                  </div>
                  <span class="skeleton skeleton--searchbar" />
                  <div class="skeleton-grid">
                    <span class="skeleton skeleton--card" />
                    <span class="skeleton skeleton--card" />
                  </div>
                  <span class="skeleton skeleton--line" />
                  <span class="skeleton skeleton--line skeleton--short" />
                </div>
              </GlassCard>
            </div>

            <footer class="phone__nav">
              <GlassTabBar
                v-model="activeTab"
                :items="tabItems"
                mode="both"
                inline
                label="主导航"
              >
                <template #icon="{ item, active }">
                  <component
                    :is="tabIcons[item.value]"
                    :size="20"
                    :stroke-width="active ? 2 : 1.5"
                  />
                </template>
              </GlassTabBar>
            </footer>
          </div>
        </div>
      </section>

      <!-- 桌面框架：无业务内容 -->
      <section class="frame-column frame-column--desktop">
        <div class="frame-label">
          <span>Desktop</span>
          <span>1440 × 900</span>
        </div>
        <div class="desktop">
          <div class="desktop__screen">
            <aside class="desktop__sidebar">
              <GlassCard class="desktop__sidebar-surface">
                <div class="desktop__sidebar-inner">
                  <div class="row desktop__brand">
                    <span class="brand-mark">RS</span>
                    <span class="desktop__brand-name">RetroSyn</span>
                  </div>

                  <nav
                    class="desktop__nav"
                    aria-label="主导航"
                  >
                    <button
                      v-for="item in desktopNav"
                      :key="item.value"
                      class="desktop__nav-item"
                      :class="{ 'is-active': activeDesktop === item.value }"
                      type="button"
                      @click="activeDesktop = item.value"
                    >
                      <component
                        :is="item.icon"
                        :size="20"
                        :stroke-width="1.5"
                      />
                      <span>{{ item.label }}</span>
                    </button>
                  </nav>

                  <div class="desktop__sidebar-spacer" />

                  <div class="desktop__actions">
                    <GlassButton
                      size="md"
                      class="desktop__new"
                    >
                      <template #icon>
                        <Plus
                          :size="16"
                          :stroke-width="1.5"
                        />
                      </template>
                      新建
                    </GlassButton>
                    <button
                      class="desktop__avatar"
                      type="button"
                      aria-label="账号"
                    />
                  </div>
                </div>
              </GlassCard>
            </aside>

            <div class="desktop__main">
              <header class="desktop__top">
                <GlassCard class="desktop__top-surface">
                  <div class="desktop__top-inner">
                    <div class="desktop__crumbs">
                      <span class="skeleton skeleton--crumb" />
                      <span class="skeleton skeleton--crumb skeleton--crumb-sm" />
                    </div>
                    <div class="row">
                      <span class="desktop__search">
                        <Search
                          :size="16"
                          :stroke-width="1.5"
                        />
                        <span class="skeleton skeleton--searchline" />
                      </span>
                      <GlassButton
                        size="sm"
                        aria-label="消息"
                      >
                        <template #icon>
                          <Bell
                            :size="18"
                            :stroke-width="1.5"
                          />
                        </template>
                      </GlassButton>
                    </div>
                  </div>
                </GlassCard>
              </header>

              <div class="desktop__content">
                <GlassCard class="desktop__canvas">
                  <div class="desktop-skeleton-layout">
                    <div class="row row--between">
                      <div
                        class="stack"
                        style="gap: 12px"
                      >
                        <span class="skeleton skeleton--heading" />
                        <span class="skeleton skeleton--subline" />
                      </div>
                      <span class="skeleton skeleton--action" />
                    </div>
                    <div class="desktop-skeleton-cards">
                      <span class="skeleton skeleton--panel" />
                      <span class="skeleton skeleton--panel" />
                      <span class="skeleton skeleton--panel" />
                    </div>
                  </div>
                </GlassCard>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.design-board {
  position: relative;
  min-height: 100dvh;
  padding: 24px;
  overflow: hidden;
  background: #07090e;
  color: #f4f6fb;
  transition: background-color 200ms ease-out;
}

.design-board.is-light {
  background: #eef2f8;
  color: #182030;
}

.ambient {
  position: absolute;
  border-radius: 999px;
  filter: blur(80px);
  opacity: 0.55;
  pointer-events: none;
}

.ambient--a {
  width: 420px;
  height: 420px;
  top: -140px;
  left: 8%;
  background: #4f8bff;
}

.ambient--b {
  width: 360px;
  height: 360px;
  right: 4%;
  top: 22%;
  background: #a66bff;
}

.ambient--c {
  width: 320px;
  height: 320px;
  bottom: -120px;
  left: 38%;
  background: #22d3ee;
  opacity: 0.4;
}

.is-light .ambient {
  opacity: 0.3;
}

.design-toolbar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 1480px;
  margin: 0 auto 24px;
}

.design-mark,
.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.design-tag {
  padding: 2px 8px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 12px;
  opacity: 0.55;
  letter-spacing: 0.08em;
}

.design-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: 390px minmax(0, 1fr);
  gap: 32px;
  align-items: start;
  max-width: 1480px;
  margin: 0 auto;
}

.frame-column {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.frame-label {
  display: flex;
  justify-content: space-between;
  padding: 0 8px;
  font-size: 12px;
  opacity: 0.55;
  letter-spacing: 0.04em;
}

/* ---------- 手机框架 ---------- */
.phone {
  width: 390px;
  height: 844px;
  padding: 10px;
  border-radius: 44px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(10, 12, 18, 0.55);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(18px);
}

.is-light .phone {
  border-color: rgba(255, 255, 255, 0.7);
  background: rgba(255, 255, 255, 0.4);
}

.phone__screen {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 36px;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 12%, rgba(79, 139, 255, 0.32), transparent 42%),
    radial-gradient(circle at 86% 26%, rgba(166, 107, 255, 0.26), transparent 40%),
    radial-gradient(circle at 50% 100%, rgba(34, 211, 238, 0.18), transparent 45%),
    #0b0e14;
}

.is-light .phone__screen {
  background:
    radial-gradient(circle at 18% 12%, rgba(79, 139, 255, 0.25), transparent 42%),
    radial-gradient(circle at 86% 26%, rgba(166, 107, 255, 0.2), transparent 40%),
    #e9eef7;
}

.phone__status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  padding: 0 20px;
  flex-shrink: 0;
}

.phone__island {
  width: 92px;
  height: 24px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.65);
}

.phone__status-icons {
  display: flex;
  gap: 6px;
}

.phone__top {
  padding: 4px 12px 8px;
  flex-shrink: 0;
}

.phone__glassbar {
  border-radius: 18px;
}

.phone__bar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px;
}

.phone__title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.phone__body {
  flex: 1;
  min-height: 0;
  padding: 4px 12px 12px;
}

.phone__stage {
  height: 100%;
  border-radius: 24px;
  padding: 16px;
}

.skeleton-layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.skeleton {
  display: block;
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.18);
}

.is-light .skeleton {
  background: rgba(51, 65, 85, 0.12);
}

.skeleton--time {
  width: 42px;
  height: 8px;
}

.skeleton--signal {
  width: 18px;
  height: 8px;
}

.skeleton--battery {
  width: 26px;
  height: 8px;
}

.skeleton--title {
  width: 112px;
  height: 20px;
}

.skeleton--pill {
  width: 64px;
  height: 24px;
  border-radius: 999px;
}

.skeleton--searchbar {
  width: 100%;
  height: 44px;
  border-radius: 14px;
}

.skeleton-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.skeleton--card {
  height: 132px;
  border-radius: 18px;
}

.skeleton--line {
  width: 100%;
  height: 10px;
}

.skeleton--short {
  width: 62%;
}

.phone__nav {
  flex-shrink: 0;
  padding: 0 12px calc(10px + env(safe-area-inset-bottom));
}

/* ---------- 桌面框架 ---------- */
.desktop {
  width: 100%;
  height: 844px;
  padding: 10px;
  border-radius: 28px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(10, 12, 18, 0.5);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.32);
  backdrop-filter: blur(18px);
}

.is-light .desktop {
  border-color: rgba(255, 255, 255, 0.75);
  background: rgba(255, 255, 255, 0.4);
}

.desktop__screen {
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr);
  gap: 12px;
  height: 100%;
  padding: 12px;
  border-radius: 20px;
  overflow: hidden;
  background:
    radial-gradient(circle at 16% 10%, rgba(79, 139, 255, 0.25), transparent 40%),
    radial-gradient(circle at 82% 22%, rgba(166, 107, 255, 0.2), transparent 42%),
    radial-gradient(circle at 48% 100%, rgba(34, 211, 238, 0.14), transparent 45%),
    #0b0e14;
}

.is-light .desktop__screen {
  background:
    radial-gradient(circle at 16% 10%, rgba(79, 139, 255, 0.2), transparent 40%),
    radial-gradient(circle at 82% 22%, rgba(166, 107, 255, 0.16), transparent 42%),
    #e9eef7;
}

.desktop__sidebar,
.desktop__main {
  min-height: 0;
  min-width: 0;
}

.desktop__sidebar-surface {
  height: 100%;
  border-radius: 20px;
}

.desktop__sidebar-inner {
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100%;
  padding: 16px 12px;
}

.desktop__brand {
  padding: 4px 8px;
}

.desktop__brand-name {
  font-size: 16px;
  font-weight: 600;
}

.desktop__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.desktop__nav-item {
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
  font-size: 14px;
  opacity: 0.72;
  cursor: pointer;
  transition:
    background-color 160ms ease-out,
    opacity 160ms ease-out,
    border-color 160ms ease-out;
}

.desktop__nav-item:hover {
  background: rgba(148, 163, 184, 0.12);
  opacity: 0.95;
}

.desktop__nav-item.is-active {
  border-color: rgba(148, 163, 184, 0.22);
  background: rgba(148, 163, 184, 0.16);
  opacity: 1;
}

.is-light .desktop__nav-item.is-active {
  background: rgba(255, 255, 255, 0.55);
}

.desktop__sidebar-spacer {
  flex: 1;
}

.desktop__actions {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 4px;
}

.desktop__new {
  flex: 1;
}

.desktop__avatar {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
  cursor: pointer;
}

.desktop__main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.desktop__top-surface {
  border-radius: 18px;
}

.desktop__top-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px;
}

.desktop__crumbs {
  display: flex;
  align-items: center;
  gap: 8px;
}

.skeleton--crumb {
  width: 84px;
  height: 10px;
}

.skeleton--crumb-sm {
  width: 48px;
  opacity: 0.6;
}

.desktop__search {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 220px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 12px;
  opacity: 0.8;
}

.skeleton--searchline {
  width: 120px;
  height: 8px;
}

.desktop__content {
  flex: 1;
  min-height: 0;
}

.desktop__canvas {
  height: 100%;
  border-radius: 20px;
  padding: 24px;
}

.desktop-skeleton-layout {
  display: flex;
  flex-direction: column;
  gap: 32px;
  height: 100%;
}

.skeleton--heading {
  width: 180px;
  height: 24px;
}

.skeleton--subline {
  width: 260px;
  height: 10px;
  opacity: 0.7;
}

.skeleton--action {
  width: 112px;
  height: 40px;
  border-radius: 12px;
}

.desktop-skeleton-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.skeleton--panel {
  height: 200px;
  border-radius: 16px;
}

@media (max-width: 1080px) {
  .design-grid {
    grid-template-columns: 1fr;
  }

  .phone {
    margin: 0 auto;
  }

  .desktop {
    height: 720px;
  }
}

@media (max-width: 720px) {
  .design-board {
    padding: 16px;
  }

  .phone {
    transform: scale(0.95);
    transform-origin: top center;
  }

  .desktop {
    display: none;
  }

  .frame-column--desktop {
    display: none;
  }
}
</style>
