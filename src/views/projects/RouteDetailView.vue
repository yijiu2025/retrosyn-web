<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowDown, Plus } from '@lucide/vue';
import BackHeader from '@/components/BackHeader.vue';
import { useRetrosynStore } from '@/stores/retrosyn';

const route = useRoute();
const router = useRouter();
const store = useRetrosynStore();

const projectId = computed(() => String(route.params.projectId));
const routeId = computed(() => String(route.params.routeId));
const project = computed(() => store.projects.find(item => item.id === projectId.value));
const currentRoute = computed(() => store.routes.find(item => item.id === routeId.value));
const steps = computed(() =>
  store.steps.filter(item => item.routeId === routeId.value).sort((a, b) => a.stepIndex - b.stepIndex)
);

const showCreate = ref(false);
const productName = ref('');
const productSmiles = ref('');
const error = ref('');

function openStep(stepId: string): void {
  void router.push({
    name: 'stepDetail',
    params: { projectId: projectId.value, routeId: routeId.value, stepId }
  });
}

async function createStep(): Promise<void> {
  error.value = '';
  if (!productSmiles.value.trim()) {
    error.value = '请填写产物 SMILES';
    return;
  }
  try {
    const step = await store.createStep(routeId.value, {
      productName: productName.value,
      productSmiles: productSmiles.value
    });
    productName.value = '';
    productSmiles.value = '';
    showCreate.value = false;
    openStep(step.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建步骤失败';
  }
}

onMounted(async () => {
  await store.init();
});
</script>

<template>
  <section class="page">
    <BackHeader
      :title="currentRoute?.name || '路线'"
      :subtitle="project?.targetName || project?.name"
      :to="{ name: 'projectDetail', params: { projectId } }"
    />
    <div
      v-if="!currentRoute"
      class="empty"
    >
      路线不存在或已删除
    </div>
    <template v-else>
      <div class="row row--between">
        <span class="caption">{{ steps.length }} 个步骤 · 从目标产物向原料逐步逆推</span>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="showCreate = !showCreate"
        >
          <Plus :size="14" />
          添加步骤
        </button>
      </div>

      <form
        v-if="showCreate"
        class="glass-card stack"
        @submit.prevent="createStep"
      >
        <div class="field">
          <label>本步产物名称</label>
          <input
            v-model="productName"
            class="input"
            placeholder="例如：中间体 A"
          >
        </div>
        <div class="field">
          <label>产物 SMILES *</label>
          <input
            v-model="productSmiles"
            class="input mono"
            placeholder="CC(=O)Oc1ccccc1C(=O)O"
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
            保存步骤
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
        v-if="steps.length === 0"
        class="empty"
      >
        该路线还没有步骤，点击「添加步骤」开始
      </div>
      <div
        v-else
        class="page"
      >
        <template
          v-for="(step, index) in steps"
          :key="step.id"
        >
          <button
            class="list-card"
            type="button"
            @click="openStep(step.id)"
          >
            <div
              class="stack"
              style="gap: 4px; text-align: left; min-width: 0"
            >
              <div class="row">
                <span class="chip chip--primary">步骤 {{ step.stepIndex }}</span>
                <strong>{{ step.productName || '未命名产物' }}</strong>
              </div>
              <span class="mono muted">{{ step.productSmiles }}</span>
              <span class="caption">
                {{ step.origin === 'manual' ? '手动创建' : step.origin }} · {{ step.status }}
              </span>
            </div>
            <span class="caption">打开 →</span>
          </button>
          <div
            v-if="index < steps.length - 1"
            class="row"
            style="justify-content: center"
            aria-hidden="true"
          >
            <ArrowDown
              :size="18"
              class="muted"
            />
          </div>
        </template>
      </div>
    </template>
  </section>
</template>
