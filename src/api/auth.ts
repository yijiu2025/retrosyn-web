/**
 * 会话接口（登录页面由 public/oauth21 打包产物承载，此处只负责父应用会话绑定）。
 * 通过本地同源 /api 代理访问，不单独部署登录页。
 */
import { get, post, request } from './http/client';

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

async function bindSession(sessionToken: string): Promise<void> {
  // 显式声明网页端来源：云端登录日志据此与「本地模型服务登录」区分。
  await request<void>('/api/auth/v1/bind-session', {
    method: 'POST',
    body: JSON.stringify({ session_token: sessionToken }),
    headers: { 'X-RetroSyn-Client': 'web' }
  });
}

async function getMe(): Promise<MeResult> {
  return get<MeResult>('/api/retrosyn/v1/me');
}

async function logout(): Promise<void> {
  await post('/api/auth/v1/logout', { app: 'retrosyn' });
}

export { bindSession, getMe, logout };
export type { MeResult };
