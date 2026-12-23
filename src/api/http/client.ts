/**
 * HTTP 基础封装：统一解包 { code, message, data, timestamp, requestId }，保留错误码。
 */
interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  timestamp?: number;
  requestId?: string;
}

class ApiError extends Error {
  code: number;
  errorCode?: string;

  constructor(message: string, code: number, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.errorCode = errorCode;
  }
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
  let payload: ApiEnvelope<T> | null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const data = payload?.data as { errorCode?: string } | null | undefined;
    throw new ApiError(payload?.message || `HTTP ${response.status}`, response.status, data?.errorCode);
  }
  if (!payload || payload.code !== 200) {
    const data = payload?.data as { errorCode?: string } | null | undefined;
    throw new ApiError(payload?.message || '请求失败', payload?.code || response.status, data?.errorCode);
  }
  return payload.data;
}

const get = <T>(path: string): Promise<T> => request<T>(path);
const post = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });
const put = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
const patch = <T>(path: string, body: unknown): Promise<T> =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
const del = <T>(path: string): Promise<T> => request<T>(path, { method: 'DELETE' });

export { request, get, post, put, patch, del, ApiError };
