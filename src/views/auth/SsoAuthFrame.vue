<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, FlaskConical } from '@lucide/vue';
import { bindSession } from '@/api/auth';
import { useAuthStore } from '@/stores/auth';

type SsoPage = 'login' | 'register' | 'forgot-password' | 'reset-password';
const props = defineProps<{ page: SsoPage }>();

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const frame = ref<HTMLIFrameElement | null>(null);
const ready = ref(false);
const busy = ref(false);
const error = ref('');

const iframeSrc = computed(() => {
  const page = props.page === 'reset-password' ? 'forgot-password' : props.page;
  const params = new URLSearchParams();
  params.set('client_id', typeof route.query.client_id === 'string' ? route.query.client_id : 'retrosyn');
  if (props.page === 'reset-password' && typeof route.query.token === 'string') {
    params.set('token', route.query.token);
  }
  const base = import.meta.env.BASE_URL || '/';
  const query = params.toString();
  return `${base}oauth21/${page}${query ? `?${query}` : ''}`;
});

function goBack(): void {
  auth.enterGuest();
  const redirect =
    typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/projects';
  void router.replace(redirect);
}

function onMessage(event: MessageEvent): void {
  if (event.origin !== window.location.origin) return;
  if (event.source !== frame.value?.contentWindow) return;
  const data = event.data as { type?: string; sessionToken?: string } | null;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SSO_READY') ready.value = true;
  if (data.type === 'LOGIN_SUCCESS' && data.sessionToken) void completeLogin(data.sessionToken);
}

async function completeLogin(sessionToken: string): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await bindSession(sessionToken);
    await auth.refresh();
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/me';
    await router.replace(redirect);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录态绑定失败，请重试';
  } finally {
    busy.value = false;
  }
}

onMounted(() => {
  window.addEventListener('message', onMessage);
  // 兜底：iframe 未发 SSO_READY 时也不永久遮挡表单
  window.setTimeout(() => {
    ready.value = true;
  }, 3000);
});

onUnmounted(() => {
  window.removeEventListener('message', onMessage);
});
</script>

<template>
  <div class="sso-page">
    <header class="sso-top">
      <button
        class="icon-btn"
        type="button"
        aria-label="返回"
        @click="goBack"
      >
        <ArrowLeft
          :size="20"
          :stroke-width="1.8"
        />
      </button>
      <span
        class="row"
        style="gap: 8px"
      >
        <FlaskConical :size="18" />
        <strong class="t-14">RetroSyn</strong>
      </span>
      <span class="t-12 muted">统一身份认证</span>
    </header>

    <div
      v-if="busy"
      class="sso-status t-12 muted"
    >
      正在同步登录态…
    </div>
    <div
      v-if="error"
      class="sso-status error-text"
    >
      {{ error }}
    </div>

    <iframe
      ref="frame"
      class="sso-frame"
      :src="iframeSrc"
      title="统一身份认证"
      allow="clipboard-write"
    />

    <footer class="sso-footer">
      <button
        class="btn btn--ghost btn--sm"
        type="button"
        @click="goBack"
      >
        暂不登录，本地使用
      </button>
      <span
        v-if="!ready"
        class="t-12 muted"
      >
        正在加载安全登录…
      </span>
    </footer>
  </div>
</template>

<style scoped>
.sso-page {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  background: var(--bg);
  color: var(--text);
}

.sso-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(var(--safe-top) + 8px) 16px 8px;
}

.sso-status {
  padding: 6px 16px;
  text-align: center;
}

.sso-frame {
  flex: 1;
  width: 100%;
  min-height: 620px;
  border: 0;
  background: transparent;
}

.sso-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 16px calc(var(--safe-bottom) + 12px);
}
</style>
