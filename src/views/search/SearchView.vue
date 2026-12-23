<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Search } from '@lucide/vue';
import BackHeader from '@/components/BackHeader.vue';
import { useRetrosynStore } from '@/stores/retrosyn';

const router = useRouter();
const store = useRetrosynStore();
const keyword = ref('');

interface SearchItem {
  type: string;
  title: string;
  subtitle: string;
  to: Record<string, unknown>;
}

const results = computed<SearchItem[]>(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return [];
  const items: SearchItem[] = [];
  for (const project of store.projects) {
    const hay = [project.name, project.targetName, project.targetSmiles, project.targetCas]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (hay.includes(q)) {
      items.push({
        type: '项目',
        title: project.targetName || project.name,
        subtitle: project.targetSmiles,
        to: { name: 'projectDetail', params: { projectId: project.id } }
      });
    }
  }
  for (const route of store.routes) {
    if (route.name.toLowerCase().includes(q) || (route.description || '').toLowerCase().includes(q)) {
      items.push({
        type: '路线',
        title: route.name,
        subtitle: route.description || '路线',
        to: { name: 'routeDetail', params: { projectId: route.projectId, routeId: route.id } }
      });
    }
  }
  for (const step of store.steps) {
    const hay = [step.productName, step.productSmiles, step.notes].filter(Boolean).join(' ').toLowerCase();
    if (hay.includes(q)) {
      items.push({
        type: '步骤',
        title: `步骤 ${step.stepIndex} · ${step.productName || '未命名产物'}`,
        subtitle: step.productSmiles,
        to: {
          name: 'stepDetail',
          params: { projectId: step.projectId, routeId: step.routeId, stepId: step.id }
        }
      });
    }
  }
  for (const note of store.notes) {
    const hay = [note.title, note.contentMd, ...(note.tags || [])].join(' ').toLowerCase();
    if (hay.includes(q)) {
      items.push({
        type: '笔记',
        title: note.title,
        subtitle: note.contentMd.slice(0, 80),
        to: { name: 'notes' }
      });
    }
  }
  return items;
});

function go(item: SearchItem): void {
  void router.push(item.to as never);
}

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <BackHeader
      title="搜索"
      :to="{ name: 'projects' }"
    />
    <div
      class="row glass-card"
      style="padding: 8px"
    >
      <Search
        :size="18"
        class="muted"
      />
      <input
        v-model="keyword"
        class="input"
        style="border: 0; box-shadow: none; min-height: 32px"
        placeholder="搜索产物、步骤、路线、笔记"
        autofocus
      >
    </div>
    <div
      v-if="!keyword.trim()"
      class="empty"
    >
      输入关键词搜索本机全部内容
    </div>
    <div
      v-else-if="results.length === 0"
      class="empty"
    >
      没有匹配结果
    </div>
    <div
      v-else
      class="stack"
    >
      <button
        v-for="(item, index) in results"
        :key="index"
        class="list-card"
        type="button"
        @click="go(item)"
      >
        <div
          class="stack"
          style="gap: 4px; text-align: left; min-width: 0"
        >
          <div class="row">
            <span class="chip chip--primary">{{ item.type }}</span>
            <strong>{{ item.title }}</strong>
          </div>
          <span class="mono muted">{{ item.subtitle }}</span>
        </div>
      </button>
    </div>
  </section>
</template>
