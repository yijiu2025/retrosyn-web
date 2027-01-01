<script setup lang="ts">
/**
 * 算力贡献 / 节点管理 / 个人模型 Key
 *
 * 部署关系：模型服务由用户自行部署（自用 + 可选反向贡献算力），
 * 本后端唯一自部署，仅通过节点主动出站协议认领真实任务并记贡献账本。
 */
import { computed, onMounted, ref } from 'vue';
import { ArrowLeft, Check, Copy, KeyRound, Plus, RefreshCw, ShieldCheck, Sparkles, Trash2 } from '@lucide/vue';
import {
  createProviderNode,
  deleteProviderNode,
  getContribution,
  getCreditSummary,
  rotateProviderNode,
  updateProviderNode,
  type ContributionSummary,
  type CreditSummary,
  type ProviderNode,
  type ProviderNodeCreated
} from '@/api/retrosyn';

type TabKey = 'overview' | 'nodes' | 'key';

const tab = ref<TabKey>('overview');
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const summary = ref<ContributionSummary | null>(null);
const credits = ref<CreditSummary | null>(null);
const creditKindText: Record<string, string> = {
  earn: '算力收益',
  spend: '任务消耗',
  topup: '管理员充值',
  refund: '失败退费'
};

const newNodeName = ref('我的算力节点');
const newNodeLimit = ref(200);
const freshToken = ref<ProviderNodeCreated | null>(null);
const copied = ref('');

const statusText = (node: ProviderNode): string => {
  if (node.status === 'online' && node.sharedEnabled) return '在线接单';
  if (node.status === 'paused') return '已暂停';
  if (node.cooldownUntil && new Date(node.cooldownUntil).getTime() > Date.now()) return '临时冷却';
  return '离线';
};

const statusClass = (node: ProviderNode): string => {
  if (node.status === 'online' && node.sharedEnabled) return 'chip--success';
  if (node.cooldownUntil && new Date(node.cooldownUntil).getTime() > Date.now()) return 'chip--warning';
  return '';
};

const sharedModelsOf = (node: ProviderNode): string[] => {
  const j = node.modelsJson || {};
  return j.shared_models?.length ? j.shared_models : (j.registered_models || []);
};

const onboardingText = computed(() => {
  const node = freshToken.value;
  if (!node) return '';
  return [
    `算力节点名称：${node.name}`,
    `中心服务端地址：${summary.value?.server_base_url || ''}`,
    `节点令牌（仅显示一次）：${node.nodeToken}`,
    '',
    '在自己部署的模型后台 →「算力共享」中：',
    '1. 启用共享算力',
    '2. 粘贴中心服务端地址与上面的节点令牌',
    '3. 选择共享模型（只上报本机已加载的模型）',
    '4. 建议开启「仅空闲时接单」，本地优先'
  ].join('\n');
});

async function copyText(text: string, tag: string): Promise<void> {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copied.value = tag;
    setTimeout(() => {
      if (copied.value === tag) copied.value = '';
    }, 1800);
  } catch {
    error.value = '复制失败，请手动选中文本复制';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const [contribution, credit] = await Promise.all([
      getContribution(),
      getCreditSummary().catch(() => null)
    ]);
    summary.value = contribution;
    credits.value = credit;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载算力贡献信息失败（需登录）';
  } finally {
    loading.value = false;
  }
}

async function createNode(): Promise<void> {
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    freshToken.value = await createProviderNode({
      name: newNodeName.value.trim() || '我的算力节点',
      dailyJobLimit: newNodeLimit.value
    });
    notice.value = '节点已创建，请立即复制并保存节点令牌（仅显示一次）';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建节点失败';
  } finally {
    busy.value = false;
  }
}

async function patchNode(node: ProviderNode, payload: Record<string, unknown>): Promise<void> {
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await updateProviderNode(node.publicId, payload);
    notice.value = '节点配置已更新';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新节点失败';
  } finally {
    busy.value = false;
  }
}

async function rotateNode(node: ProviderNode): Promise<void> {
  if (!window.confirm('轮换后旧令牌立即失效，需在模型后台同步更新。确认继续？')) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    freshToken.value = await rotateProviderNode(node.publicId);
    notice.value = '令牌已轮换，旧令牌立即失效；新令牌仅显示一次';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '轮换令牌失败';
  } finally {
    busy.value = false;
  }
}

async function removeNode(node: ProviderNode): Promise<void> {
  if (!window.confirm(`确认删除节点「${node.name}」？该节点的贡献账本记录会保留。`)) return;
  busy.value = true;
  error.value = '';
  try {
    await deleteProviderNode(node.publicId);
    notice.value = '节点已删除';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除节点失败';
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="page contribution-page">
    <header class="row row--between">
      <button
        class="btn btn--ghost btn--sm"
        type="button"
        @click="$router.push({ name: 'me' })"
      >
        <ArrowLeft :size="14" />
        我的
      </button>
      <button
        class="btn btn--ghost btn--sm"
        type="button"
        :disabled="loading"
        @click="load"
      >
        <RefreshCw :size="14" />
        刷新
      </button>
    </header>

    <div
      v-if="error"
      class="error-text"
    >
      {{ error }}
    </div>
    <div
      v-if="notice"
      class="success-text"
    >
      {{ notice }}
    </div>

    <div class="tabs">
      <button
        class="tab-btn"
        :class="{ 'is-active': tab === 'overview' }"
        type="button"
        @click="tab = 'overview'"
      >
        <Sparkles :size="14" />
        贡献总览
      </button>
      <button
        class="tab-btn"
        :class="{ 'is-active': tab === 'nodes' }"
        type="button"
        @click="tab = 'nodes'"
      >
        <KeyRound :size="14" />
        算力节点
      </button>
      <button
        class="tab-btn"
        :class="{ 'is-active': tab === 'key' }"
        type="button"
        @click="tab = 'key'"
      >
        <ShieldCheck :size="14" />
        模型 Key
      </button>
    </div>

    <!-- 贡献总览 -->
    <template v-if="tab === 'overview' && summary">
      <article
        v-if="credits"
        class="card stack-sm"
      >
        <div class="row row--between">
          <div class="stack-sm" style="gap: 2px">
            <span class="t-12 muted">可用积分</span>
            <strong class="t-22 fw-600 tabular">{{ credits.balance.toFixed(2) }}</strong>
          </div>
          <span class="chip chip--primary">算力产出低 · 任务消耗高</span>
        </div>
        <div class="row row--between" style="gap: 8px; flex-wrap: wrap">
          <div class="stack-sm" style="gap: 2px">
            <span class="t-12 muted">算力积分（贡献获得）</span>
            <strong class="t-16 tabular">{{ credits.earnBalance.toFixed(2) }}</strong>
          </div>
          <div class="stack-sm" style="gap: 2px">
            <span class="t-12 muted">购买积分（管理员充值）</span>
            <strong class="t-16 tabular">{{ credits.purchasedBalance.toFixed(2) }}</strong>
          </div>
        </div>
        <div class="caption">
          提供算力：仅有效结果结算，约 {{ credits.earnPerSec.toFixed(3) }} 分/秒（搜索 ×{{ credits.searchEarnWeight }}），
          单任务≤{{ credits.maxEarnPerJob.toFixed(2) }} 分、每日≤{{ credits.dailyEarnCap }} 分；自用任务不计分。
          发布任务：预测 {{ credits.baseCost.predict }} 分起、搜索 {{ credits.baseCost.search }} 分起，步数/路线/时限越多消耗越高；
          扣减优先使用算力积分，购买积分单独统计、不参与算力收益与消耗核算，可通过联系管理员充值。
        </div>
        <div
          v-if="credits.recent.length"
          class="stack-sm"
        >
          <div class="t-12 fw-600">积分流水</div>
          <div
            v-for="entry in credits.recent.slice(0, 10)"
            :key="entry.publicId"
            class="row row--between ledger-row"
          >
            <div class="stack-sm" style="gap: 2px">
              <strong class="t-12 fw-600">{{ creditKindText[entry.kind] || entry.kind }}</strong>
              <span class="t-12 muted">{{ entry.note || '' }}</span>
            </div>
            <strong
              class="t-14 tabular"
              :class="entry.delta >= 0 ? 'fw-600' : ''"
            >{{ entry.delta >= 0 ? '+' : '' }}{{ entry.delta.toFixed(2) }}</strong>
          </div>
        </div>
      </article>

      <article class="card stack-sm">
        <div class="row row--between">
          <div class="stack-sm" style="gap: 2px">
            <span class="t-12 muted">累计贡献分</span>
            <strong class="t-22 fw-600 tabular">{{ summary.credits.toFixed(2) }}</strong>
          </div>
          <span
            class="chip"
            :class="summary.gate_enabled ? 'chip--warning' : 'chip--success'"
          >
            {{ summary.gate_enabled ? `门禁开启 · ${summary.min_credits} 分解锁` : '门禁未开启' }}
          </span>
        </div>
        <div class="contrib-metrics">
          <div class="metric">
            <span class="t-12 muted">成功任务</span>
            <strong class="t-16 tabular">{{ summary.doneJobs }}</strong>
          </div>
          <div class="metric">
            <span class="t-12 muted">在线节点</span>
            <strong class="t-16 tabular">{{ summary.onlineProviders }} / {{ summary.providers.length }}</strong>
          </div>
          <div class="metric">
            <span class="t-12 muted">累计算力时长</span>
            <strong class="t-16 tabular">{{ (summary.durationMs / 60000).toFixed(1) }} 分</strong>
          </div>
          <div class="metric">
            <span class="t-12 muted">可疑计分拦截</span>
            <strong class="t-16 tabular">{{ summary.suspiciousJobs || 0 }}</strong>
          </div>
        </div>
        <div
          v-if="summary.sharedModels.length"
          class="chips-row"
        >
          <span class="t-12 muted">在线共享模型：</span>
          <span
            v-for="m in summary.sharedModels"
            :key="m"
            class="chip chip--primary"
          >{{ m }}</span>
        </div>
      </article>

      <article class="card stack-sm">
        <div class="t-14 fw-600">最近贡献记录</div>
        <div
          v-if="!summary.recent.length"
          class="caption"
        >
          暂无记录。创建算力节点并在自己的模型服务中启用共享后，完成社区任务即可累计贡献分。
        </div>
        <div
          v-for="(entry, idx) in summary.recent"
          :key="String(entry.publicId || idx)"
          class="row row--between ledger-row"
        >
          <div class="stack-sm" style="gap: 2px">
            <strong class="t-12 fw-600">{{ entry.model || entry.kind || '算力任务' }}</strong>
            <span class="t-12 muted tabular">{{ String(entry.createdAt || '').slice(0, 19).replace('T', ' ') }}</span>
          </div>
          <div class="row">
            <span
              class="chip"
              :class="entry.status === 'done' ? 'chip--success' : (entry.status === 'suspicious' ? 'chip--warning' : '')"
            >{{ entry.status === 'done' ? '已计分' : (entry.status === 'suspicious' ? '未计分' : entry.status) }}</span>
            <strong class="t-14 tabular">+{{ Number(entry.credits || 0).toFixed(2) }}</strong>
          </div>
        </div>
      </article>
    </template>

    <!-- 算力节点 -->
    <template v-if="tab === 'nodes' && summary">
      <article class="card stack-sm">
        <div class="t-14 fw-600">签发新节点</div>
        <div class="caption">
          模型服务由你自己部署。签发节点令牌后，在自己的模型后台「算力共享」中填入中心地址与令牌即可反向贡献算力；令牌只存哈希，明文仅显示一次。
        </div>
        <div class="field">
          <label>节点名称</label>
          <input
            v-model="newNodeName"
            class="input"
            placeholder="例如：实验室 4070 节点"
          >
        </div>
        <div class="field">
          <label>每日接单上限（防刷分 / 防独占）</label>
          <input
            v-model.number="newNodeLimit"
            class="input"
            type="number"
            min="1"
            max="10000"
          >
        </div>
        <button
          class="btn btn--primary"
          type="button"
          :disabled="busy"
          @click="createNode"
        >
          <Plus :size="15" />
          签发节点令牌
        </button>
      </article>

      <article
        v-if="freshToken"
        class="card stack-sm token-card"
      >
        <div class="row row--between">
          <strong class="t-14 fw-600">一键接入信息（令牌仅显示一次）</strong>
          <button
            class="btn btn--sm"
            type="button"
            @click="copyText(onboardingText, 'onboard')"
          >
            <Check v-if="copied === 'onboard'" :size="14" />
            <Copy v-else :size="14" />
            {{ copied === 'onboard' ? '已复制' : '复制全部' }}
          </button>
        </div>
        <div class="field">
          <label>中心服务端地址</label>
          <div class="row">
            <input
              class="input mono"
              readonly
              :value="summary.server_base_url"
            >
            <button
              class="btn btn--sm"
              type="button"
              @click="copyText(summary.server_base_url, 'server')"
            >
              {{ copied === 'server' ? '已复制' : '复制' }}
            </button>
          </div>
        </div>
        <div class="field">
          <label>节点令牌（nsk_...）</label>
          <div class="row">
            <input
              class="input mono"
              readonly
              :value="freshToken.nodeToken"
            >
            <button
              class="btn btn--sm"
              type="button"
              @click="copyText(freshToken?.nodeToken || '', 'token')"
            >
              {{ copied === 'token' ? '已复制' : '复制' }}
            </button>
          </div>
        </div>
        <div class="caption">
          填入位置：自部署模型服务管理后台 →「算力共享」→ 服务端地址 / Provider Token。开启「仅空闲时接单」，共享模型按本机已加载模型选择。
        </div>
      </article>

      <article class="card stack-sm">
        <div class="t-14 fw-600">我的节点（{{ summary.providers.length }}）</div>
        <div
          v-if="!summary.providers.length"
          class="caption"
        >
          还没有算力节点，先签发一个节点令牌。
        </div>
        <div
          v-for="node in summary.providers"
          :key="node.publicId"
          class="node-card stack-sm"
        >
          <div class="row row--between row--wrap">
            <div class="stack-sm" style="gap: 2px">
              <strong class="t-14 fw-600">{{ node.name }}</strong>
              <span class="t-12 muted mono">{{ node.publicId }}</span>
            </div>
            <span
              class="chip"
              :class="statusClass(node)"
            >{{ statusText(node) }}</span>
          </div>

          <div class="chips-row">
            <span class="chip">今日 {{ node.dailyUsed || 0 }} / {{ node.dailyJobLimit || 200 }}</span>
            <span class="chip">并发 {{ node.maxConcurrency || 1 }}</span>
            <span
              v-if="node.tokenRotationSuggested"
              class="chip chip--warning"
            >令牌已 {{ node.tokenAgeDays }} 天，建议轮换</span>
            <span
              v-for="m in sharedModelsOf(node)"
              :key="m"
              class="chip chip--primary"
            >{{ m }}</span>
          </div>

          <label class="row row--between t-12">
            <span>对外共享算力</span>
            <input
              type="checkbox"
              :checked="node.sharedEnabled"
              :disabled="busy"
              @change="patchNode(node, { sharedEnabled: ($event.target as HTMLInputElement).checked })"
            >
          </label>
          <label class="row row--between t-12">
            <span>仅空闲时接单</span>
            <input
              type="checkbox"
              :checked="node.idleOnly"
              :disabled="busy"
              @change="patchNode(node, { idleOnly: ($event.target as HTMLInputElement).checked })"
            >
          </label>
          <div class="params-grid">
            <label class="field">
              <span>最大并发</span>
              <input
                class="input"
                type="number"
                min="1"
                max="16"
                :value="node.maxConcurrency || 1"
                @change="patchNode(node, { maxConcurrency: Number(($event.target as HTMLInputElement).value) })"
              >
            </label>
            <label class="field">
              <span>日接单上限</span>
              <input
                class="input"
                type="number"
                min="1"
                max="10000"
                :value="node.dailyJobLimit || 200"
                @change="patchNode(node, { dailyJobLimit: Number(($event.target as HTMLInputElement).value) })"
              >
            </label>
          </div>
          <div class="row row--wrap">
            <button
              class="btn btn--sm"
              type="button"
              :disabled="busy"
              @click="rotateNode(node)"
            >
              轮换令牌
            </button>
            <button
              class="btn btn--sm btn--ghost btn--danger"
              type="button"
              :disabled="busy"
              @click="removeNode(node)"
            >
              <Trash2 :size="13" />
              删除
            </button>
          </div>
        </div>
      </article>
    </template>

    <!-- 模型 Key 说明 -->
    <template v-if="tab === 'key'">
      <article class="card stack-sm">
        <div class="t-14 fw-600">个人模型服务 Key</div>
        <div class="caption">
          云端与模型节点之间不再使用任何静态服务端令牌；直连模型服务时，请在本地模型节点管理后台「Key 管理中心」创建个人 API Key（sk-rs-...），
          或在节点上通过通用 oauth21 登录界面主动登录以同步账号与算力贡献。
        </div>
      </article>
    </template>
  </section>
</template>

<style scoped>
.contrib-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--rs-radius-sm);
  background: var(--surface-subtle);
}

.ledger-row {
  padding-top: 8px;
  border-top: 1px solid var(--border);
}

.token-card {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.node-card {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--rs-radius-sm);
  background: var(--surface-subtle);
}

.node-card .params-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.contribution-page :deep(.tabs) {
  margin-bottom: 0;
}

@media (min-width: 720px) {
  .contrib-metrics {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
