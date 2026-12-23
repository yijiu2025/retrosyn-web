<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Plus, Search } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';

const router = useRouter();
const store = useRetrosynStore();

const keyword = ref('');
const showCreate = ref(false);
const form = ref({ name: '', targetName: '', targetSmiles: '', targetCas: '' });
const saving = ref(false);
const error = ref('');

const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const list = [...store.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!q) return list;
  return list.filter(item =>
    [item.name, item.targetName, item.targetSmiles, item.targetCas]
      .filter(Boolean)
      .some(value => String(value).toLowerCase().includes(q))
  );
});

function routeCount(projectId: string): number {
  return store.routes.filter(route => route.projectId === projectId).length;
}

function openProject(id: string): void {
  void router.push({ name: 'projectDetail', params: { projectId: id } });
}

async function createProject(): Promise<void> {
  error.value = '';
  if (!form.value.targetSmiles.trim()) {
    error.value = '请填写目标产物 SMILES';
    return;
  }
  saving.value = true;
  try {
    const project = await store.createProject({
      name: form.value.name,
      targetName: form.value.targetName,
      targetSmiles: form.value.targetSmiles,
      targetCas: form.value.targetCas
    });
    showCreate.value = false;
    form.value = { name: '', targetName: '', targetSmiles: '', targetCas: '' };
    openProject(project.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建失败';
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <header class="row row--between">
      <div>
        <h1 class="page-title">
          项目
        </h1>
        <div class="caption">
          数据保存在本机；云端仅用于备份
        </div>
      </div>
      <button
        class="btn btn--primary"
        type="button"
        @click="showCreate = !showCreate"
      >
        <Plus :size="16" />
        新建项目
      </button>
    </header>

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
        placeholder="搜索目标名称 / SMILES / CAS"
      >
    </div>

    <form
      v-if="showCreate"
      class="glass-card stack"
      @submit.prevent="createProject"
    >
      <h2 class="section-title">
        新建项目
      </h2>
      <div class="field">
        <label>目标产物名称</label>
        <input
          v-model="form.targetName"
          class="input"
          placeholder="例如：阿司匹林"
        >
      </div>
      <div class="field">
        <label>目标产物 SMILES *</label>
        <input
          v-model="form.targetSmiles"
          class="input mono"
          placeholder="CC(=O)Oc1ccccc1C(=O)O"
        >
      </div>
      <div class="row row--wrap">
        <div
          class="field"
          style="flex: 1; min-width: 180px"
        >
          <label>项目名称（可选）</label>
          <input
            v-model="form.name"
            class="input"
            placeholder="默认使用目标名称"
          >
        </div>
        <div
          class="field"
          style="flex: 1; min-width: 140px"
        >
          <label>CAS（可选）</label>
          <input
            v-model="form.targetCas"
            class="input"
            placeholder="50-78-2"
          >
        </div>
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
          :disabled="saving"
        >
          {{ saving ? '创建中…' : '创建项目' }}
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
      v-if="filtered.length === 0"
      class="empty"
    >
      {{ keyword ? '没有匹配的项目' : '暂无项目，点击右上角「新建项目」开始' }}
    </div>
    <div
      v-else
      class="stack"
    >
      <button
        v-for="project in filtered"
        :key="project.id"
        class="list-card"
        type="button"
        @click="openProject(project.id)"
      >
        <div
          class="stack"
          style="gap: 4px; min-width: 0; text-align: left"
        >
          <strong>{{ project.targetName || project.name }}</strong>
          <span class="mono muted">{{ project.targetSmiles }}</span>
          <span class="caption">
            {{ routeCount(project.id) }} 条路线 · 更新于 {{ new Date(project.updatedAt).toLocaleString() }}
          </span>
        </div>
        <span class="chip chip--primary">{{ project.status === 'active' ? '进行中' : project.status }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.page-title {
  margin: 0;
  font-size: var(--rs-font-heading);
}

.section-title {
  margin: 0;
  font-size: var(--rs-font-title);
}
</style>
