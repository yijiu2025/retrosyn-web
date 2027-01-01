<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowLeft, FlaskConical, LogOut } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth';
import SsoAuthFrame from './SsoAuthFrame.vue';

const router = useRouter();
const auth = useAuthStore();
const busy = ref(false);

function applyStoredTheme(): void {
  try {
    const saved = localStorage.getItem('retrosyn-theme');
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    const theme = saved === 'light' || saved === 'dark' ? saved : prefersDark ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
  } catch {
    // 忽略主题读取失败
  }
}

function goBack(): void {
  if (window.history.state?.back) {
    router.back();
    return;
  }
  void router.push({ name: 'me' });
}

async function logout(): Promise<void> {
  busy.value = true;
  await auth.logout();
  busy.value = false;
}

onMounted(() => {
  applyStoredTheme();
  void auth.refresh();
});
</script>

<template>
  <SsoAuthFrame
    v-if="!auth.me"
    page="login"
  />

  <div
    v-else
    class="login-page"
  >
    <header class="login-top">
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
    </header>

    <main class="login-main">
      <div class="login-brand">
        <span class="login-brand__mark">
          <FlaskConical
            :size="26"
            :stroke-width="1.8"
          />
        </span>
        <h1>RetroSyn</h1>
        <p class="t-12 muted">
          登录后使用 LLM 分析、OCR 与云端备份
        </p>
      </div>

      <article class="card stack-sm">
        <div class="row row--between">
          <div
            class="row"
            style="gap: 12px"
          >
            <span class="login-avatar">
              {{ (auth.me.user.name || auth.me.user.username || 'R').slice(0, 1).toUpperCase() }}
            </span>
            <div
              class="stack-sm"
              style="gap: 2px"
            >
              <strong class="t-16 fw-600">{{ auth.me.user.name || auth.me.user.username }}</strong>
              <span class="t-12 muted">{{ auth.me.user.email || auth.me.user.uid }}</span>
            </div>
          </div>
          <span class="badge accent">{{ auth.me.quota.member ? 'PRO' : 'FREE' }}</span>
        </div>
        <div class="row row--wrap">
          <button
            class="btn btn--primary"
            type="button"
            @click="router.replace({ name: 'me' })"
          >
            返回我的
          </button>
          <button
            class="btn"
            type="button"
            :disabled="busy"
            @click="logout"
          >
            <LogOut :size="15" />
            退出登录
          </button>
        </div>
      </article>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100dvh;
  background: var(--bg);
  color: var(--text);
}

.login-top {
  display: flex;
  align-items: center;
  padding: calc(var(--safe-top) + 8px) 16px 8px;
}

.login-main {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  max-width: 420px;
  margin: 0 auto;
  padding: 8px 16px 32px;
}

.login-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 0 4px;
  text-align: center;
}

.login-brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: var(--accent);
  color: var(--accent-contrast);
}

.login-brand h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.login-brand p {
  margin: 0;
}

.login-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
</style>
