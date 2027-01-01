<script setup lang="ts">
/**
 * 结构式画板 —— Ketcher 3.14（React 组件，Vue↔React 桥接）。
 * 按计划使用现有 Ketcher/Indigo WASM 库，不再自研 SVG 编辑器。
 * ketcher-standalone 的 WASM 内联在 worker 中，必须动态 import 懒加载。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { LoaderCircle, RotateCcw } from '@lucide/vue';
import type { Ketcher } from 'ketcher-core';
import type { Root } from 'react-dom/client';

const props = defineProps<{
  fullscreen?: boolean;
  /** 画板就绪后自动载入的初始结构（SMILES 或 Molfile） */
  initialSmiles?: string;
}>();

const host = ref<HTMLDivElement | null>(null);
const status = ref<'loading' | 'ready' | 'error'>('loading');
const errMsg = ref('');

let ketcher: Ketcher | null = null;
let reactRoot: Root | null = null;
let booting: Promise<void> | null = null;
let readyPromise: Promise<Ketcher> | null = null;
let readyResolve: ((k: Ketcher) => void) | null = null;
let disposed = false;

function boot(): Promise<void> {
  if (booting) return booting;
  booting = (async () => {
    const el = host.value;
    if (!el) throw new Error('画板容器尚未挂载');
    const [react, reactDom, ketcherReact, ketcherStandalone] = await Promise.all([
      import('react'),
      import('react-dom/client'),
      import('ketcher-react'),
      import('ketcher-standalone')
    ]);
    await import('ketcher-react/dist/index.css');
    if (disposed) return;

    const root = reactDom.createRoot(el);
    reactRoot = root;
    root.render(
      react.createElement(ketcherReact.Editor, {
        staticResourcesUrl: '',
        structServiceProvider: new ketcherStandalone.StandaloneStructServiceProvider(),
        errorHandler: (message: string) => {
          errMsg.value = message;
        },
        onInit: (k: Ketcher) => {
          ketcher = k;
          status.value = 'ready';
          readyResolve?.(k);
        }
      })
    );
  })().catch((e: unknown) => {
    status.value = 'error';
    errMsg.value = e instanceof Error ? e.message : String(e);
    booting = null;
    throw e instanceof Error ? e : new Error(String(e));
  });
  return booting;
}

async function whenReady(): Promise<Ketcher> {
  await boot();
  if (ketcher) return ketcher;
  if (!readyPromise) {
    readyPromise = new Promise<Ketcher>(resolve => {
      readyResolve = resolve;
    });
  }
  return readyPromise;
}

function retry(): void {
  status.value = 'loading';
  errMsg.value = '';
  initialApplied = false;
  void boot()
    .then(() => whenReady())
    .then(() => applyInitial())
    .catch(() => {});
}

let initialApplied = false;

async function applyInitial(): Promise<void> {
  if (initialApplied) return;
  const input = (props.initialSmiles || '').trim();
  if (!input) return;
  initialApplied = true;
  try {
    const k = await whenReady();
    await k.setMolecule(input, { needZoom: true });
  } catch {
    initialApplied = false;
    errMsg.value = '初始结构载入失败，可重新打开画板重试';
  }
}

watch(
  () => props.initialSmiles,
  () => {
    if (status.value === 'ready') void applyInitial();
  }
);

onMounted(() => {
  void boot()
    .then(() => whenReady())
    .then(() => applyInitial())
    .catch(() => {});
});

onBeforeUnmount(() => {
  disposed = true;
  try {
    reactRoot?.unmount();
  } catch {
    // 卸载阶段忽略
  }
  reactRoot = null;
  ketcher = null;
});

async function getMolfile(): Promise<string> {
  const k = await whenReady();
  return k.getMolfile();
}

async function getSmiles(): Promise<string> {
  const k = await whenReady();
  return k.getSmiles();
}

async function setMolecule(input: string): Promise<void> {
  if (!input.trim()) return;
  const k = await whenReady();
  await k.setMolecule(input, { needZoom: true });
}

async function clear(): Promise<void> {
  const k = await whenReady();
  await k.setMolecule('');
}

async function isEmpty(): Promise<boolean> {
  const k = await whenReady();
  try {
    const mol = await k.getMolfile();
    if (!mol) return true;
    const counts = mol.split(/\r?\n/)[3] ?? '';
    const n = Number.parseInt(counts.slice(0, 3), 10);
    return !Number.isFinite(n) || n === 0;
  } catch {
    return true;
  }
}

defineExpose({ getMolfile, getSmiles, setMolecule, clear, isEmpty });
</script>

<template>
  <div
    class="ked"
    :class="{ 'ked--fullscreen': fullscreen }"
  >
    <div
      ref="host"
      class="ked__host"
    />
    <div
      v-if="status !== 'ready'"
      class="ked__mask"
    >
      <LoaderCircle
        v-if="status === 'loading'"
        :size="24"
        class="ked__spin"
      />
      <RotateCcw
        v-else
        :size="20"
      />
      <strong>{{ status === 'error' ? '画板加载失败' : '正在加载结构式画板…' }}</strong>
      <span
        v-if="status === 'error'"
        class="caption"
      >{{ errMsg }}</span>
      <button
        v-if="status === 'error'"
        class="btn btn--sm"
        type="button"
        @click="retry"
      >
        重试
      </button>
    </div>
  </div>
</template>

<style scoped>
.ked {
  position: relative;
}

.ked--fullscreen {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.ked__host {
  height: clamp(400px, 54vh, 600px);
  min-height: 320px;
  overflow: hidden;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: #ffffff;
}

.ked--fullscreen .ked__host {
  flex: 1;
  height: 100%;
  min-height: 0;
  border: 0;
  border-radius: 0;
}

.ked--fullscreen .ked__mask {
  border: 0;
  border-radius: 0;
}

.ked__mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 24px;
  border: 1px solid var(--rs-border);
  border-radius: var(--rs-radius-sm);
  background: var(--rs-surface-solid);
  color: var(--rs-text);
  text-align: center;
}

.ked__spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
