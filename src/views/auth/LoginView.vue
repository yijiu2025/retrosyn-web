<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, FlaskConical, LogOut, RefreshCw } from '@lucide/vue';
import {
  bindSession,
  generateCaptcha,
  getMe,
  loginWithPassword,
  verifyCaptcha
} from '@/api/auth';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const username = ref('');
const password = ref('');
const captchaValue = ref('');
const captchaKey = ref('');
const captchaImage = ref('');
const keepLogin = ref(true);
const busy = ref(false);
const error = ref('');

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

async function loadCaptcha(): Promise<void> {
  try {
    const data = await generateCaptcha();
    captchaKey.value = data.captchaKey;
    captchaImage.value = data.captchaImage;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '获取验证码失败';
  }
}

function goBack(): void {
  if (window.history.state?.back) {
    router.back();
    return;
  }
  void router.push({ name: 'me' });
}

async function submit(): Promise<void> {
  error.value = '';
  if (!username.value.trim() || !password.value) {
    error.value = '请输入账号和密码';
    return;
  }
  if (!captchaValue.value.trim()) {
    error.value = '请输入图形验证码';
    return;
  }
  busy.value = true;
  try {
    await verifyCaptcha(captchaKey.value, captchaValue.value.trim());
    const result = await loginWithPassword({
      username: username.value.trim(),
      password: password.value,
      captchaKey: captchaKey.value,
      keepLogin: keepLogin.value
    });
    if (result.session_token) await bindSession(result.session_token);
    const me = await getMe();
    auth.me = me;
    auth.checked = true;
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/me';
    await router.replace(redirect);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败';
    captchaValue.value = '';
    await loadCaptcha();
  } finally {
    busy.value = false;
  }
}

async function logout(): Promise<void> {
  busy.value = true;
  await auth.logout();
  busy.value = false;
}

onMounted(async () => {
  applyStoredTheme();
  await auth.refresh();
  await loadCaptcha();
});
</script>

<template>
  <div class="login-page">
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

      <article
        v-if="auth.me"
        class="card stack-sm"
      >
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

      <form
        v-else
        class="card stack-sm"
        @submit.prevent="submit"
      >
        <div class="field">
          <label>账号 / 邮箱</label>
          <input
            v-model="username"
            class="input"
            autocomplete="username"
            placeholder="用户名或邮箱"
          >
        </div>
        <div class="field">
          <label>密码</label>
          <input
            v-model="password"
            class="input"
            type="password"
            autocomplete="current-password"
            placeholder="密码"
          >
        </div>
        <div class="field">
          <label>图形验证码</label>
          <div class="row">
            <input
              v-model="captchaValue"
              class="input"
              maxlength="6"
              placeholder="输入图中字符"
            >
            <button
              class="btn btn--ghost btn--sm"
              type="button"
              aria-label="刷新验证码"
              @click="loadCaptcha"
            >
              <RefreshCw :size="14" />
            </button>
          </div>
          <img
            v-if="captchaImage"
            :src="captchaImage"
            alt="图形验证码"
            class="login-captcha"
          >
        </div>
        <label
          class="row t-12 muted"
          style="gap: 6px"
        >
          <input
            v-model="keepLogin"
            type="checkbox"
          >
          记住我（长期登录）
        </label>
        <div
          v-if="error"
          class="error-text"
        >
          {{ error }}
        </div>
        <button
          class="btn btn--primary login-submit"
          type="submit"
          :disabled="busy"
        >
          {{ busy ? '登录中…' : '登录' }}
        </button>
        <button
          class="btn btn--ghost login-skip"
          type="button"
          @click="goBack"
        >
          暂不登录，本地使用
        </button>
      </form>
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

.login-captcha {
  width: 120px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #fff;
}

.login-submit {
  width: 100%;
}

.login-skip {
  width: 100%;
}
</style>
