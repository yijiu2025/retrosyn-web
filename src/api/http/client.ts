/**
 * HTTP 基础封装（骨架）：统一解包 { code, message, data, timestamp, requestId }。
 * 后续补充 401 刷新、SSE、上传与离线错误处理。
 */
interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  timestamp?: number;
  requestId?: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = (await response.json()) as ApiEnvelope<T>;
  if (payload.code !== 200) {
    throw new Error(payload.message || '请求失败');
  }
  return payload.data;
}

const get = <T>(path: string): Promise<T> => request<T>(path);
const post = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });

export { request, get, post };
