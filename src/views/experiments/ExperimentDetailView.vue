<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Plus, X } from '@lucide/vue';
import { useRetrosynStore } from '@/stores/retrosyn';
import type { ExperimentTimelineEvent } from '@/local/types';

const route = useRoute();
const store = useRetrosynStore();

const experimentId = computed(() => String(route.params.experimentId));
const experiment = computed(() => store.experiments.find(item => item.id === experimentId.value));
const step = computed(() => {
  if (!experiment.value?.stepId) return undefined;
  return store.steps.find(item => item.id === experiment.value?.stepId);
});
const project = computed(() => {
  if (!experiment.value?.projectId) return undefined;
  return store.projects.find(item => item.id === experiment.value?.projectId);
});

const statusLabels: Record<string, string> = {
  planned: '计划',
  running: '进行中',
  completed: '完成',
  failed: '失败'
};
const statusClass = computed(() => {
  const status = experiment.value?.status;
  if (status === 'completed') return 'chip--success';
  if (status === 'running') return 'chip--primary';
  return '';
});

const sheetOpen = ref(false);
const eventType = ref('点板 TLC');
const desc = ref('');
const eluent = ref('PE:EA = 5:1');
const stain = ref('UV254');
const rf = ref('Rf = 0.42');
const result = ref('部分转化');
const isEndpoint = ref(false);
const saveError = ref('');

const eventTypes = ['点板 TLC', '观察', '加料', '取样', '条件', '反应终点', '其他'];
const stains = ['UV254', '碘', '磷钼酸', '高锰酸钾'];
const results = ['未反应', '部分转化', '反应完成', '过夜反应', '需补加'];

const events = computed<ExperimentTimelineEvent[]>(() => experiment.value?.timeline || []);

function openSheet(): void {
  saveError.value = '';
  eventType.value = '点板 TLC';
  desc.value = '';
  sheetOpen.value = true;
}

function nowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

async function saveEvent(): Promise<void> {
  if (!experiment.value) return;
  let text = desc.value.trim();
  let type = eventType.value;
  if (type === '点板 TLC') {
    const parts = `${eluent.value} · ${stain.value} · ${rf.value} · ${result.value}`;
    text = text ? `${parts} · ${text}` : parts;
    if (isEndpoint.value) type = '反应终点';
  }
  if (!text) {
    saveError.value = '请填写记录内容';
    return;
  }
  const event: ExperimentTimelineEvent = {
    id: `ev-${Date.now()}`,
    time: nowTime(),
    type,
    desc: text,
    occurredAt: new Date().toISOString()
  };
  await store.updateExperiment(experiment.value.id, {
    timeline: [event, ...events.value]
  });
  sheetOpen.value = false;
}

onMounted(() => {
  void store.init();
});
</script>

<template>
  <section class="page">
    <div
      v-if="!experiment"
      class="empty"
    >
      实验记录不存在或已删除
    </div>
    <template v-else>
      <article class="card stack-sm">
        <div class="row row--between">
          <strong class="t-16 fw-600">{{ experiment.title }}</strong>
          <span
            class="chip"
            :class="statusClass"
          >{{ statusLabels[experiment.status] || experiment.status }}</span>
        </div>
        <div class="t-12 muted mono">
          {{ project?.targetName || project?.name || '实验' }}
          <template v-if="step">
            · 第 {{ step.stepIndex }} 步 · {{ step.productName || step.productSmiles }}
          </template>
        </div>
        <div
          v-if="experiment.objective"
          class="t-12 muted"
        >
          目标：{{ experiment.objective }}
        </div>
        <div
          v-if="step?.conditionsJson"
          class="row row--wrap"
        >
          <span
            v-if="step.conditionsJson.solvent"
            class="chip"
          >{{ step.conditionsJson.solvent }}</span>
          <span
            v-if="step.conditionsJson.temperature"
            class="chip"
          >{{ step.conditionsJson.temperature }}</span>
          <span
            v-if="step.conditionsJson.time"
            class="chip"
          >{{ step.conditionsJson.time }}</span>
        </div>
      </article>

      <article
        v-if="experiment.procedureMd || experiment.observations"
        class="card stack-sm"
      >
        <template v-if="experiment.procedureMd">
          <div class="t-14 fw-600">
            操作步骤
          </div>
          <p class="pre t-12 muted">
            {{ experiment.procedureMd }}
          </p>
        </template>
        <template v-if="experiment.observations">
          <div class="t-14 fw-600">
            现象观察
          </div>
          <p class="pre t-12 muted">
            {{ experiment.observations }}
          </p>
        </template>
      </article>

      <div class="row row--between">
        <span class="t-14 fw-600">实验时间线 ({{ events.length }})</span>
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click="openSheet"
        >
          <Plus :size="14" />
          添加记录
        </button>
      </div>

      <div
        v-if="events.length === 0"
        class="empty-state"
      >
        暂无时间线记录
      </div>
      <div
        v-else
        class="stack-sm"
      >
        <article
          v-for="event in events"
          :key="event.id"
          class="card stack-sm"
          style="padding: 12px 14px"
        >
          <div class="row row--between">
            <span
              class="chip"
              :class="event.type === '反应终点' ? 'chip--success' : 'chip--primary'"
            >{{ event.type }}</span>
            <span class="t-12 mono muted">{{ event.time }}</span>
          </div>
          <div class="t-12 muted">
            {{ event.desc }}
          </div>
        </article>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="sheetOpen"
        class="tlc-backdrop"
        @click.self="sheetOpen = false"
      >
        <section class="tlc-sheet">
          <div class="tlc-handle" />
          <div class="row row--between">
            <strong class="t-16 fw-600">添加实验记录</strong>
            <button
              class="icon-btn"
              type="button"
              aria-label="关闭"
              @click="sheetOpen = false"
            >
              <X
                :size="18"
                :stroke-width="1.6"
              />
            </button>
          </div>

          <div class="field">
            <label>类型</label>
            <select
              v-model="eventType"
              class="select"
            >
              <option
                v-for="item in eventTypes"
                :key="item"
                :value="item"
              >
                {{ item }}
              </option>
            </select>
          </div>

          <template v-if="eventType === '点板 TLC'">
            <div class="field">
              <label>展开剂比例</label>
              <input
                v-model="eluent"
                class="input mono"
                placeholder="PE:EA = 5:1"
              >
            </div>
            <div class="row">
              <div
                class="field"
                style="flex: 1"
              >
                <label>显色方式</label>
                <select
                  v-model="stain"
                  class="select"
                >
                  <option
                    v-for="item in stains"
                    :key="item"
                    :value="item"
                  >
                    {{ item }}
                  </option>
                </select>
              </div>
              <div
                class="field"
                style="flex: 1"
              >
                <label>Rf / 斑点说明</label>
                <input
                  v-model="rf"
                  class="input mono"
                >
              </div>
            </div>
            <div class="field">
              <label>结论</label>
              <select
                v-model="result"
                class="select"
              >
                <option
                  v-for="item in results"
                  :key="item"
                  :value="item"
                >
                  {{ item }}
                </option>
              </select>
            </div>
            <label class="row t-12 muted">
              <input
                v-model="isEndpoint"
                type="checkbox"
              >
              <span>标记为反应终点</span>
            </label>
          </template>

          <div class="field">
            <label>备注</label>
            <textarea
              v-model="desc"
              class="textarea"
              rows="2"
              :placeholder="eventType === '点板 TLC' ? '斑点说明（可选）' : '记录内容'"
            />
          </div>

          <div
            v-if="saveError"
            class="error-text"
          >
            {{ saveError }}
          </div>
          <div class="row">
            <button
              class="btn"
              style="flex: 1"
              type="button"
              @click="sheetOpen = false"
            >
              取消
            </button>
            <button
              class="btn btn--primary"
              style="flex: 1"
              type="button"
              @click="saveEvent"
            >
              保存记录
            </button>
          </div>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.tlc-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
}

.tlc-sheet {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(100%, 412px);
  max-height: 86dvh;
  padding: 12px 16px calc(var(--safe-bottom) + 8px);
  overflow-y: auto;
  border-radius: 24px 24px 0 0;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.tlc-handle {
  width: 36px;
  height: 4px;
  margin: 0 auto 2px;
  border-radius: 999px;
  background: var(--border-strong);
}
</style>
