<script setup lang="ts">
import { ref } from 'vue';

const KEY = 'retrosyn-provider-settings';
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
})();

const name = ref(String(saved.name || '我的算力节点'));
const shared = ref(saved.shared !== false);
const idleOnly = ref(saved.idleOnly !== false);
const maxConcurrency = ref(Number(saved.maxConcurrency) || 1);
const message = ref('');

function save(): void {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      name: name.value.trim(),
      shared: shared.value,
      idleOnly: idleOnly.value,
      maxConcurrency: Math.max(1, Number(maxConcurrency.value) || 1)
    })
  );
  message.value = '节点配置已保存到本机';
}
</script>

<template>
  <section class="page">
    <article class="card stack-sm">
      <div class="row row--between">
        <div>
          <div class="t-14 fw-600">
            {{ name || '我的算力节点' }}
          </div>
          <div class="t-12 muted">
            节点尚未连接（需运行 retrosyn-infer --connect）
          </div>
        </div>
        <span class="chip">离线</span>
      </div>
      <div class="row row--wrap">
        <span class="chip">共享状态：未连接</span>
        <span class="chip">今日服务：0</span>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        节点配置
      </div>
      <div class="field">
        <label>节点名称</label>
        <input
          v-model="name"
          class="input"
          placeholder="我的算力节点"
        >
      </div>
      <label class="row row--between">
        <span class="t-14">共享算力</span>
        <input
          v-model="shared"
          type="checkbox"
        >
      </label>
      <label class="row row--between">
        <span class="t-14">仅空闲时接单</span>
        <input
          v-model="idleOnly"
          type="checkbox"
        >
      </label>
      <div class="field">
        <label>最大并发</label>
        <input
          v-model="maxConcurrency"
          class="input mono"
          type="number"
          min="1"
          max="8"
        >
      </div>
      <div class="row">
        <button
          class="btn btn--primary"
          type="button"
          @click="save"
        >
          保存配置
        </button>
      </div>
      <div
        v-if="message"
        class="success-text"
      >
        {{ message }}
      </div>
    </article>

    <article class="card stack-sm">
      <div class="t-14 fw-600">
        如何接入
      </div>
      <div class="t-12 muted">
        在本机或 GPU 服务器运行模型后端并开启社区算力模式，使用 CoreFlow 下发的 provider token 连接中心。本地控制台地址和 Token 管理将在节点接入后显示。
      </div>
    </article>
  </section>
</template>
