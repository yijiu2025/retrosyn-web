import { get, post } from './http/client';

interface CaptchaResult {
  captchaKey: string;
  captchaImage: string;
}

interface PublicKeyResult {
  key: JsonWebKey;
  kid: string;
  alg: string;
}

interface LoginResult {
  session_token?: string;
  accessToken?: string;
  user?: { id?: string; username?: string; name?: string };
  action?: string;
  consentKey?: string;
}

interface MeResult {
  user: {
    id?: number | string;
    uid?: string;
    username?: string;
    name?: string;
    email?: string;
    roles?: string[];
  };
  quota: { used: number; limit: number; remaining: number; member: boolean };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function generateCaptcha(): Promise<CaptchaResult> {
  return get<CaptchaResult>('/api/verify/v1/generate-captcha');
}

async function verifyCaptcha(captchaKey: string, captchaValue: string): Promise<void> {
  await post('/api/verify/v1/verify-captcha', { captchaKey, captchaValue });
}

async function fetchPublicKey(): Promise<PublicKeyResult> {
  const res = await fetch('/api/oauth2.1/crypto/public-key', { credentials: 'include' });
  if (!res.ok) throw new Error(`获取加密公钥失败（HTTP ${res.status}）`);
  const data = (await res.json()) as PublicKeyResult;
  if (!data?.key || !data?.kid) throw new Error('加密公钥响应无效');
  return data;
}

async function loginWithPassword(payload: {
  username: string;
  password: string;
  captchaKey: string;
  keepLogin: boolean;
}): Promise<LoginResult> {
  const { key, kid } = await fetchPublicKey();
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    key,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
  const plain = JSON.stringify({
    username: payload.username,
    password: payload.password,
    type: 'pwd',
    keepLogin: payload.keepLogin
  });
  const encryptedBytes = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    cryptoKey,
    new TextEncoder().encode(plain)
  );
  const encrypted = bytesToBase64(new Uint8Array(encryptedBytes));
  const nonce = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return post<LoginResult>('/api/oauth2.1/login', {
    encrypted,
    timestamp: Date.now(),
    nonce,
    kid,
    captchaKey: payload.captchaKey,
    client_id: 'retrosyn',
    scope: 'openid profile email',
    keepLogin: payload.keepLogin
  });
}

async function bindSession(sessionToken: string): Promise<void> {
  await post('/api/auth/v1/bind-session', { session_token: sessionToken });
}

async function getMe(): Promise<MeResult> {
  return get<MeResult>('/api/retrosyn/v1/me');
}

async function logout(): Promise<void> {
  await post('/api/auth/v1/logout', { app: 'retrosyn' });
}

export {
  generateCaptcha,
  verifyCaptcha,
  loginWithPassword,
  bindSession,
  getMe,
  logout
};
export type { MeResult, LoginResult };
