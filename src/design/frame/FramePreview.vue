<script setup lang="ts">
import { ref } from 'vue';
import { FolderKanban, NotebookPen, UserRound, Wrench } from '@lucide/vue';
import { GlassTabBar, type GlassTabBarItem } from '@thegw/liquidglass-vue';

const activeTab = ref('projects');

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
</script>

<template>
  <div class="menu-stage">
    <div
      class="menu-stage__ambient"
      aria-hidden="true"
    >
      <span class="menu-blob menu-blob--a" />
      <span class="menu-blob menu-blob--b" />
      <span class="menu-blob menu-blob--c" />
    </div>

    <div class="menu-center">
      <div class="menu-wrap">
        <GlassTabBar
          v-model="activeTab"
          :items="tabItems"
          mode="both"
          inline
          label="主导航"
          class="menu-bar"
        >
          <template #icon="{ item, active }">
            <component
              :is="tabIcons[item.value]"
              :size="20"
              :stroke-width="active ? 2 : 1.5"
            />
          </template>
        </GlassTabBar>
      </div>
    </div>
  </div>
</template>

<style scoped>
.menu-stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 100dvh;
  padding: 24px;
  overflow: hidden;
  background: #eef2f8;
}

.menu-stage__ambient {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.menu-blob {
  position: absolute;
  border-radius: 999px;
  filter: blur(80px);
  opacity: 0.32;
}

.menu-blob--a {
  top: 12%;
  left: 16%;
  width: 320px;
  height: 320px;
  background: #4f8bff;
}

.menu-blob--b {
  right: 14%;
  bottom: 18%;
  width: 280px;
  height: 280px;
  background: #a66bff;
}

.menu-blob--c {
  bottom: 8%;
  left: 38%;
  width: 240px;
  height: 240px;
  background: #22d3ee;
}

.menu-center {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: center;
  width: 100%;
}

.menu-wrap {
  width: min(360px, calc(100vw - 32px));
}

.menu-bar {
  width: 100%;
}

@media (prefers-color-scheme: dark) {
  .menu-stage {
    background: #07090e;
  }

  .menu-blob {
    opacity: 0.45;
  }
}
</style>
