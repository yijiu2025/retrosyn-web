<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Plus } from '@lucide/vue';
import BackHeader from '@/components/BackHeader.vue';
import { useRetrosynStore } from '@/stores/retrosyn';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const projectId = computed(() => String(route.params.projectId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const routes = computed(() => store.routes.filter(item => item.projectId === projectId.value));
const showCreate = ref(false);
const routeName = ref('');
const routeDesc = ref('');
const error = ref('');

function stepCount(routeId: string): number {
  return store.steps.filter(step => step.routeId === routeId).length;
}

function openRoute(id: string): void {
  void router.push({
    name: 'routeDetail',
    params: { projectId: projectId.value, routeId: id }
  });
}

async function createRoute(): Promise<void> {
  error.value = '';
  if (!project.value) return;
  try {
    const created = await store.createRoute(projectId.value, routeName.value || `路线 ${routes.value.length + 1}`, routeDesc.value);
    routeName.value = '';
    routeDesc.value = '';
    showCreate.value = false;
    openRoute(created.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建路线失败';
  }
}

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <BackHeader
      title="项目详情"
      :to="{ name: 'projects' }"
    />
    <div
      v-if="!project"
      class="empty"
    >
      项目不存在或已删除
    </div>
    <template v-else>
      <article class="glass-card stack">
        <div class="row row--between row--wrap">
          <div>
            <h2 style="margin: 0">
              {{ project.targetName || project.name }}
            </h2>
            <div
              class="mono muted"
              style="margin-top: 4px"
            >
              {{ project.targetSmiles }}
            </div>
          </div>
          <span class="chip chip--primary">{{ project.status }}</span>
        </div>
        <div class="row row--wrap">
          <span
            v-if="project.targetCas"
            class="chip"
          >CAS {{ project.targetCas }}</span>
          <span class="chip">{{ routes.length }} 条路线</span>
          <span class="chip">本地存储</span>
        </div>
      </article>

      <div class="row row--between">
        <h2 style="margin: 0; font-size: var(--rs-font-title)">
          路线列表
        </h2>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="showCreate = !showCreate"
        >
          <Plus :size="14" />
          新建路线
        </button>
      </div>

      <form
        v-if="showCreate"
        class="glass-card stack"
        @submit.prevent="createRoute"
      >
        <div class="field">
          <label>路线名称</label>
          <input
            v-model="routeName"
            class="input"
            placeholder="例如：拆分路线 A"
          >
        </div>
        <div class="field">
          <label>说明（可选）</label>
          <input
            v-model="routeDesc"
            class="input"
            placeholder="策略、来源或备注"
          >
        </div>
        <div
          v-if="error"
          class="error-text"
        >
          {{ error }}
        </div>
        <div class="row">
          <button
            class="btn btn--primary"
            type="submit"
          >
            创建并进入
          </button>
          <button
            class="btn btn--ghost"
            type="button"
            @click="showCreate = false"
          >
            取消
          </button>
        </div>
      </form>

      <div
        v-if="routes.length === 0"
        class="empty"
      >
        还没有路线，点击「新建路线」开始设计步骤
      </div>
      <div
        v-else
        class="stack"
      >
        <button
          v-for="item in routes"
          :key="item.id"
          class="list-card"
          type="button"
          @click="openRoute(item.id)"
        >
          <div
            class="stack"
            style="gap: 4px; text-align: left"
          >
            <strong>{{ item.name }}</strong>
            <span
              v-if="item.description"
              class="caption"
            >{{ item.description }}</span>
            <span class="caption">{{ stepCount(item.id) }} 个步骤</span>
          </div>
          <span class="chip">步骤链</span>
        </button>
      </div>
    </template>
  </section>
</template>
