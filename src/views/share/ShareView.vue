<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { getPublicShare, type PublicShareData } from '@/api/retrosyn';

const route = useRoute();
const token = computed(() => String(route.params.token));
const loading = ref(true);
const error = ref('');
const data = ref<PublicShareData | null>(null);

const steps = computed(() =>
  [...(data.value?.content?.steps || [])].sort((a, b) => (a.stepIndex || 0) - (b.stepIndex || 0))
);

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    data.value = await getPublicShare(token.value);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '分享不存在或已失效';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <section class="share-page">
    <header class="glass-card share-header">
      <span class="share-logo">RS</span>
      <div>
        <strong>RetroSyn 路线分享</strong>
        <div class="caption">
          只读快照 · 创建于 {{ data?.content?.sharedAt ? new Date(data.content.sharedAt).toLocaleString() : '—' }}
        </div>
      </div>
    </header>

    <div
      v-if="loading"
      class="empty"
    >
      加载中…
    </div>
    <div
      v-else-if="error"
      class="empty error-text"
    >
      {{ error }}
    </div>
    <template v-else-if="data">
      <article class="glass-card stack">
        <div class="caption">
          目标产物
        </div>
        <h1 class="share-title">
          {{ data.content.project?.targetName || data.content.project?.name || '未命名项目' }}
        </h1>
        <div
          v-if="data.content.project?.targetSmiles"
          class="mono muted"
        >
          {{ data.content.project.targetSmiles }}
        </div>
        <div class="row row--wrap">
          <span
            v-if="data.content.project?.targetCas"
            class="chip"
          >CAS {{ data.content.project.targetCas }}</span>
          <span class="chip">{{ steps.length }} 个步骤</span>
          <span class="chip">{{ data.viewCount }} 次查看</span>
        </div>
      </article>

      <article class="glass-card stack">
        <div class="caption">
          路线
        </div>
        <strong style="font-size: 16px">{{ data.content.route?.name || '路线' }}</strong>
        <p
          v-if="data.content.route?.description"
          class="caption"
          style="margin: 0"
        >
          {{ data.content.route.description }}
        </p>
      </article>

      <div
        v-if="steps.length === 0"
        class="empty"
      >
        快照中没有步骤
      </div>
      <article
        v-for="(step, index) in steps"
        :key="index"
        class="glass-card stack"
      >
        <div class="row row--between row--wrap">
          <div class="row">
            <span class="chip chip--primary">步骤 {{ step.stepIndex || index + 1 }}</span>
            <strong>{{ step.productName || '未命名产物' }}</strong>
          </div>
        </div>
        <div class="mono muted">
          {{ step.productSmiles }}
        </div>
        <template v-if="step.conditionsJson">
          <div class="row row--wrap">
            <span
              v-if="step.conditionsJson.solvent"
              class="chip"
            >溶剂：{{ step.conditionsJson.solvent }}</span>
            <span
              v-if="step.conditionsJson.temperature"
              class="chip"
            >温度：{{ step.conditionsJson.temperature }}</span>
            <span
              v-if="step.conditionsJson.time"
              class="chip"
            >时间：{{ step.conditionsJson.time }}</span>
          </div>
          <p
            v-if="step.conditionsJson.notes"
            class="caption"
            style="margin: 0; white-space: pre-wrap"
          >
            {{ step.conditionsJson.notes }}
          </p>
        </template>
        <template v-if="step.experiments && step.experiments.length > 0">
          <div class="caption">
            实验记录
          </div>
          <div
            v-for="(exp, i) in step.experiments"
            :key="i"
            class="share-sub"
          >
            <strong>{{ exp.title }}</strong>
            <p
              v-if="exp.observations"
              class="caption"
              style="margin: 4px 0 0; white-space: pre-wrap"
            >
              {{ exp.observations }}
            </p>
          </div>
        </template>
        <template v-if="step.analyses && step.analyses.length > 0">
          <div class="caption">
            AI 分析
          </div>
          <div
            v-for="(ana, i) in step.analyses"
            :key="i"
            class="share-sub"
          >
            <strong>{{ ana.title || ana.module }}</strong>
            <pre class="pre">{{ ana.text }}</pre>
          </div>
        </template>
      </article>
    </template>
  </section>
</template>

<style scoped>
.share-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 860px;
  margin: 0 auto;
  padding: 16px;
  min-height: 100dvh;
  background: var(--rs-bg);
}

.share-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.share-logo {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: var(--rs-primary);
  color: #fff;
  font-size: 12px;
}

.share-title {
  margin: 0;
  font-size: var(--rs-font-heading);
}

.share-sub {
  padding: 10px;
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-2);
}

.pre {
  margin: 6px 0 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: var(--rs-font-body);
}
</style>
