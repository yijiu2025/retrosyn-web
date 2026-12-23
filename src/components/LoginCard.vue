<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { LogIn, LogOut, RefreshCw } from '@lucide/vue';
import {
  bindSession,
  generateCaptcha,
  getMe,
  loginWithPassword,
  logout,
  verifyCaptcha,
  type MeResult
} from '@/api/auth';

const emit = defineEmits<{ changed: [me: MeResult | null] }>();

const checking = ref(true);
const me = ref<MeResult | null>(null);
const username = ref('');
const password = ref('');
const captchaValue = ref('');
const captchaKey = ref('');
const captchaImage = ref('');
const keepLogin = ref(true);
const busy = ref(false);
const error = ref('');

async function loadCaptcha(): Promise<void> {
  try {
    const data = await generateCaptcha();
    captchaKey.value = data.captchaKey;
    captchaImage.value = data.captchaImage;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '获取验证码失败';
  }
}

async function refreshMe(): Promise<void> {
  try {
    const data = await getMe();
    me.value = data;
    emit('changed', data);
  } catch {
    me.value = null;
    emit('changed', null);
  }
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
    const data = await getMe();
    me.value = data;
    emit('changed', data);
    username.value = '';
    password.value = '';
    captchaValue.value = '';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败';
    captchaValue.value = '';
    await loadCaptcha();
  } finally {
    busy.value = false;
  }
}

async function doLogout(): Promise<void> {
  error.value = '';
  busy.value = true;
  try {
    await logout();
  } catch {
    // 即使会话已失效也清理本地显示
  }
  me.value = null;
  emit('changed', null);
  busy.value = false;
}

onMounted(async () => {
  await Promise.all([refreshMe(), loadCaptcha()]);
  checking.value = false;
});
</script>

<template>
  <article class="glass-card stack">
    <div class="row">
      <LogIn :size="18" />
      <h2 class="login-title">
        账号
      </h2>
    </div>

    <div
      v-if="checking"
      class="caption"
    >
      正在检查登录状态…
    </div>
    <template v-else-if="me">
      <div class="row row--between row--wrap">
        <div
          class="stack"
          style="gap: 2px"
        >
          <strong>{{ me.user.name || me.user.username || '已登录用户' }}</strong>
          <span class="caption">{{ me.user.email || me.user.uid }}</span>
        </div>
        <button
          class="btn btn--sm"
          type="button"
          :disabled="busy"
          @click="doLogout"
        >
          <LogOut :size="14" />
          退出登录
        </button>
      </div>
      <div class="row row--wrap">
        <span class="chip chip--primary">{{ me.quota.member ? '会员' : '普通用户' }}</span>
        <span class="chip">项目配额 {{ me.quota.used }} / {{ me.quota.limit }}</span>
        <span
          v-for="role in me.user.roles"
          :key="role"
          class="chip"
        >{{ role }}</span>
      </div>
    </template>

    <form
      v-else
      class="stack"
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
        class="row caption"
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
      <div class="row">
        <button
          class="btn btn--primary"
          type="submit"
          :disabled="busy"
        >
          {{ busy ? '登录中…' : '登录' }}
        </button>
      </div>
      <div class="caption">
        登录后可调用 LLM 分析、OCR 与云端备份；本机数据仍为本机所有。
      </div>
    </form>
  </article>
</template>

<style scoped>
.login-title {
  margin: 0;
  font-size: var(--rs-font-title);
}

.login-captcha {
  width: 120px;
  height: 44px;
  border: 1px solid var(--rs-border);
  border-radius: 8px;
  background: #fff;
}
</style>
