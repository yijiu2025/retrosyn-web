<script setup lang="ts">
/**
 * 我的模型设备：一个用户可自部署多个模型服务。
 *
 * - 本地模型后台用同一账号登录 oauth21 后自动归属，无需绑定码或认领；
 * - 登录后列出归属当前账号的所有模型设备（在线状态、设备码、模型、访问地址）
 * - 支持签发新节点令牌、配置访问地址、开启「直接使用」、轮换/删除设备
 * - 「设为当前推理设备」把该设备写入本地模型设置，全局搜索/预测直接走云端直连
 */
import { computed, onMounted, ref } from 'vue';
import { ArrowLeft, Check, Copy, Cpu, Play, Plus, RefreshCw, ShieldCheck, Trash2, Zap } from '@lucide/vue';
import {
  createMyDevice,
  deleteMyDevice,
  listMyDevices,
  rotateMyDevice,
  runMyDevice,
  updateMyDevice,
  type MyDevice
} from '@/api/retrosyn';
import { useAuthStore } from '@/stores/auth';
import { upsertModelProfile } from '@/local/model-settings';

const auth = useAuthStore();
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const items = ref<MyDevice[]>([]);
const onlineCount = ref(0);
const copied = ref('');
const expanded = ref('');
const freshToken = ref('');

const newName = ref('我的模型设备');
const runSmiles = ref('');
const runKind = ref<'predict' | 'search'>('predict');
const runOutput = ref('');

const isLoggedIn = computed(() => Boolean(auth.me?.user));
const selectedDirect = computed(() => items.value.filter(d => d.directEnabled && d.baseUrl));

async function copyText(text: string, tag: string): Promise<void> {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copied.value = tag;
    setTimeout(() => { if (copied.value === tag) copied.value = ''; }, 1800);
  } catch {
    error.value = '复制失败，请手动选中复制';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const data = await listMyDevices();
    items.value = data.items || [];
    onlineCount.value = Number(data.online_count || 0);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载我的模型设备失败（需登录）';
  } finally {
    loading.value = false;
  }
}

async function createDevice(): Promise<void> {
  busy.value = true;
  error.value = '';
  notice.value = '';
  freshToken.value = '';
  try {
    const created = await createMyDevice({ name: newName.value.trim() || '我的模型设备' });
    freshToken.value = created.nodeToken || '';
    notice.value = '设备已签发，请立即复制节点令牌（仅显示一次）并填入本地模型后台「算力共享」';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '签发设备失败';
  } finally {
    busy.value = false;
  }
}

async function patchDevice(device: MyDevice, payload: Record<string, unknown>, okText = '设备配置已更新'): Promise<void> {
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await updateMyDevice(device.publicId, payload);
    notice.value = okText;
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新设备失败';
  } finally {
    busy.value = false;
  }
}

async function rotateDevice(device: MyDevice): Promise<void> {
  if (!window.confirm(`轮换「${device.name}」的节点令牌后旧令牌立即失效，需在模型后台同步更新。确认继续？`)) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  freshToken.value = '';
  try {
    const updated = await rotateDeviceInternal(device);
    freshToken.value = updated.nodeToken || '';
    notice.value = '令牌已轮换，新令牌仅显示一次';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '轮换令牌失败';
  } finally {
    busy.value = false;
  }
}

async function rotateDeviceInternal(device: MyDevice): Promise<MyDevice> {
  return rotateMyDevice(device.publicId);
}

async function removeDevice(device: MyDevice): Promise<void> {
  if (!window.confirm(`确认删除模型设备「${device.name}」？该设备的贡献账本会保留。`)) return;
  busy.value = true;
  error.value = '';
  notice.value = '';
  try {
    await deleteMyDevice(device.publicId);
    notice.value = '模型设备已删除';
    await load();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除设备失败';
  } finally {
    busy.value = false;
  }
}

function useDevice(device: MyDevice): void {
  const model = device.models?.[0] || '';
  upsertModelProfile({
    id: `device-${device.publicId}`,
    name: `我的设备 · ${device.name}`,
    vendor: 'my-device',
    mode: 'device',
    baseUrl: device.baseUrl || '',
    apiKey: '',
    model,
    devicePublicId: device.publicId,
    deviceCode: device.deviceCode,
    timeoutMs: 120000
  });
  notice.value = `已将「${device.name}」设为当前推理设备，搜索与预测将直接使用这台模型服务`;
}

async function runDirect(device: MyDevice): Promise<void> {
  if (!runSmiles.value.trim()) {
    error.value = '请输入用于测试的 SMILES，再直接使用该设备';
    return;
  }
  busy.value = true;
  error.value = '';
  runOutput.value = '';
  try {
    const out = await runMyDevice(device.publicId, {
      kind: runKind.value,
      params: { smiles: runSmiles.value.trim(), num_results: 3, ...(device.models?.[0] ? { model: device.models[0] } : {}) }
    });
    runOutput.value = JSON.stringify(out.result, null, 2);
    notice.value = `已通过「${device.name}」完成 ${runKind.value === 'search' ? '搜索' : '预测'}`;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '直接使用设备失败';
  } finally {
    busy.value = false;
  }
}

function toggleExpand(publicId: string): void {
  expanded.value = expanded.value === publicId ? '' : publicId;
  runOutput.value = '';
}

onMounted(load);
</script>

<template>
  <section class="page devices-page">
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

    <div class="devices-hero">
      <div class="row row--between row--wrap">
        <div class="stack-sm" style="gap: 4px">
          <h2 class="t-20 fw-600">我的模型设备</h2>
          <p class="t-12 muted">
            一个账号可部署多台本地模型服务；登录后在这里查看自己的设备，并直接使用指定设备推理。
          </p>
        </div>
        <span class="chip chip--primary">共 {{ items.length }} 台 · 在线 {{ onlineCount }} 台</span>
      </div>
    </div>

    <div
      v-if="error"
      class="error-text"
    >{{ error }}</div>
    <div
      v-if="notice"
      class="success-text"
    >{{ notice }}</div>

    <div
      v-if="!isLoggedIn"
      class="card stack-sm"
    >
      <div class="t-14 fw-600">请先登录云端账号</div>
      <p class="caption">
        模型设备归属只由登录会话确定，不采信客户端自报的用户身份。未登录时本地模型服务仍可独立使用，也可以匿名提供算力，但不会显示在「我的模型设备」中。
      </p>
      <button
        class="btn btn--primary"
        type="button"
        @click="$router.push({ name: 'login', query: { redirect: '/settings/my-devices' } })"
      >
        前往登录
      </button>
    </div>

    <template v-else>
      <!-- 接入说明 -->
      <article class="card stack-sm">
        <div class="row row--between row--wrap">
          <div class="stack-sm" style="gap: 2px">
            <strong class="t-14 fw-600">
              <ShieldCheck :size="15" />
              自动归属 · 无需绑定码
            </strong>
            <span class="caption">在自部署模型后台「云端账号」用当前账号登录通用 oauth21 登录页，本机设备会按永久设备码自动出现在这个列表里；同一账号可部署多台模型服务。</span>
          </div>
        </div>
      </article>

      <!-- 签发新节点令牌 -->
      <article class="card stack-sm">
        <div class="t-14 fw-600">签发新模型设备令牌</div>
        <p class="caption">
          也可以在这里签发节点令牌，填入自部署模型后台「算力共享」的服务端地址与 Provider Token；令牌只存哈希，明文仅显示一次。
        </p>
        <div class="row row--wrap">
          <input
            v-model="newName"
            class="input"
            style="max-width: 260px"
            placeholder="设备名称"
          >
          <button
            class="btn"
            type="button"
            :disabled="busy"
            @click="createDevice"
          >
            <Plus :size="15" />
            签发节点令牌
          </button>
        </div>
        <div
          v-if="freshToken"
          class="token-card stack-sm"
        >
          <div class="row row--between">
            <strong class="t-12 fw-600">节点令牌（仅显示一次）</strong>
            <button
              class="btn btn--sm"
              type="button"
              @click="copyText(freshToken, 'fresh')"
            >
              <Check v-if="copied === 'fresh'" :size="13" />
              <Copy v-else :size="13" />
              {{ copied === 'fresh' ? '已复制' : '复制' }}
            </button>
          </div>
          <code class="mono t-12">{{ freshToken }}</code>
        </div>
      </article>

      <!-- 设备列表 -->
      <article class="card stack-sm">
        <div class="row row--between row--wrap">
          <strong class="t-14 fw-600">设备列表（{{ items.length }}）</strong>
          <span
            v-if="selectedDirect.length"
            class="chip chip--success"
          >{{ selectedDirect.length }} 台已开启直接使用</span>
        </div>
        <div
          v-if="!items.length"
          class="caption"
        >
          还没有模型设备。在自部署模型后台用同一账号登录云端，设备会自动出现在这里；也可以在这里签发节点令牌接入。
        </div>
        <div
          v-for="device in items"
          :key="device.publicId"
          class="device-card stack-sm"
        >
          <div class="row row--between row--wrap">
            <div class="stack-sm" style="gap: 2px">
              <strong class="t-14 fw-600">{{ device.name }}</strong>
              <span class="t-12 muted mono">{{ device.publicId }}</span>
            </div>
            <div class="row row--wrap">
              <span
                class="chip"
                :class="device.online ? 'chip--success' : ''"
              >{{ device.online ? '在线' : '离线' }}</span>
              <span
                v-if="device.directEnabled"
                class="chip chip--primary"
              >可直接使用</span>
            </div>
          </div>

          <div class="chips-row">
            <span
              v-if="device.deviceCode"
              class="chip mono"
            >
              设备码 {{ device.deviceCode }}
              <button
                class="link-btn"
                type="button"
                @click="copyText(device.deviceCode, device.publicId + '-code')"
              >{{ copied === device.publicId + '-code' ? '已复制' : '复制' }}</button>
            </span>
            <span
              v-for="m in device.models"
              :key="m"
              class="chip chip--primary"
            >{{ m }}</span>
          </div>

          <div class="params-grid">
            <label class="field">
              <span>设备访问地址（本机或内网 http(s)://主机:端口）</span>
              <input
                class="input mono"
                :value="device.baseUrl"
                placeholder="例如 http://192.168.1.10:8001"
                @change="patchDevice(device, { baseUrl: ($event.target as HTMLInputElement).value.trim() })"
              >
            </label>
            <label class="row row--between t-12 device-toggle">
              <span>开启「直接使用」（用我的设备直接推理）</span>
              <input
                type="checkbox"
                :checked="device.directEnabled"
                :disabled="busy"
                @change="patchDevice(device, { directEnabled: ($event.target as HTMLInputElement).checked })"
              >
            </label>
          </div>

          <div class="row row--wrap">
            <button
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="!device.directEnabled || !device.baseUrl"
              @click="useDevice(device)"
            >
              <Zap :size="13" />
              设为当前推理设备
            </button>
            <button
              class="btn btn--sm"
              type="button"
              @click="toggleExpand(device.publicId)"
            >
              <Play :size="13" />
              {{ expanded === device.publicId ? '收起直接使用' : '直接使用此设备' }}
            </button>
            <button
              class="btn btn--sm"
              type="button"
              :disabled="busy"
              @click="rotateDevice(device)"
            >
              轮换令牌
            </button>
            <button
              class="btn btn--sm btn--ghost btn--danger"
              type="button"
              :disabled="busy"
              @click="removeDevice(device)"
            >
              <Trash2 :size="13" />
              删除
            </button>
          </div>

          <div
            v-if="expanded === device.publicId"
            class="stack-sm run-box"
          >
            <div class="t-12 fw-600">直接使用 · {{ device.name }}</div>
            <p class="caption">通过云端签名令牌直连这台设备执行推理，不经过社区派单与积分结算。</p>
            <div class="params-grid">
              <label class="field">
                <span>调用类型</span>
                <select
                  v-model="runKind"
                  class="input"
                >
                  <option value="predict">预测（逆合成单步）</option>
                  <option value="search">搜索（多步路线）</option>
                </select>
              </label>
              <label class="field">
                <span>目标产物 SMILES</span>
                <input
                  v-model="runSmiles"
                  class="input mono"
                  placeholder="例如 CCO"
                >
              </label>
            </div>
            <button
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="busy"
              @click="runDirect(device)"
            >
              <Cpu :size="13" />
              立即在这台设备上运行
            </button>
            <pre
              v-if="runOutput"
              class="run-output mono"
            >{{ runOutput }}</pre>
          </div>
        </div>
      </article>
    </template>
  </section>
</template>

<style scoped>
.devices-hero {
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--rs-radius-sm);
  background: var(--surface-subtle);
}

.devices-page :deep(.params-grid) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.device-card {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--rs-radius-sm);
  background: var(--surface-subtle);
}

.device-toggle {
  align-self: end;
  padding-bottom: 10px;
}

.token-card {
  padding: 10px 12px;
  border: 1px solid var(--accent);
  border-radius: var(--rs-radius-sm);
  background: var(--accent-soft);
  word-break: break-all;
}

.link-btn {
  border: 0;
  padding: 0 4px;
  background: transparent;
  color: var(--accent);
  font-size: 11px;
  cursor: pointer;
}

.run-box {
  padding: 10px;
  border: 1px dashed var(--border);
  border-radius: var(--rs-radius-sm);
  background: var(--surface-base);
}

.run-output {
  max-height: 260px;
  overflow: auto;
  margin: 0;
  padding: 10px;
  border-radius: var(--rs-radius-sm);
  background: var(--surface-subtle);
  font-size: 11px;
}

@media (max-width: 640px) {
  .devices-page :deep(.params-grid) {
    grid-template-columns: 1fr;
  }
}
</style>
