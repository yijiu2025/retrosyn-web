/** 固定公开地址分发：换服务器只改 GitHub 上的 endpoint.json，客户端自动跟随。 */
export const ENDPOINT_URLS = [
  'https://yijiu2025.github.io/retrosyn-infer/endpoint.json',
  'https://raw.githubusercontent.com/yijiu2025/retrosyn-infer/main/docs/public/endpoint.json',
  'https://cdn.jsdelivr.net/gh/yijiu2025/retrosyn-infer@main/docs/public/endpoint.json',
  'https://yijiu2025.github.io/retrosyn/endpoint.json'
] as const;

export const FALLBACK_API_BASE = 'http://103.236.82.211:5005';

export interface EndpointConfig {
  api_base: string;
  oauth_base?: string;
  admin_base?: string;
  notice?: string;
  updated_at?: string;
  version?: number;
}

const LS_KEY = 'retrosyn:endpoint';

export function normalizeOrigin(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const p = new URL(url.trim());
    if (!['http:', 'https:'].includes(p.protocol) || p.username || p.password || p.pathname !== '/' || p.search || p.hash) {
      return null;
    }
    return p.origin;
  } catch {
    return null;
  }
}

export function cachedEndpoint(): EndpointConfig | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; config?: EndpointConfig };
    if (!parsed?.config?.api_base || !normalizeOrigin(parsed.config.api_base)) return null;
    if (parsed.at && Date.now() - parsed.at > 24 * 60 * 60 * 1000) return null;
    return parsed.config;
  } catch {
    return null;
  }
}

function saveEndpoint(config: EndpointConfig): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ at: Date.now(), config }));
  } catch {
    /* 隐私模式不可写时忽略 */
  }
}

export async function fetchEndpoint(force = false): Promise<{ config: EndpointConfig | null; source: string }> {
  const cached = cachedEndpoint();
  if (!force && cached) return { config: cached, source: 'local_cache' };
  const minute = Math.floor(Date.now() / 60000);
  for (const url of ENDPOINT_URLS) {
    try {
      const target = url.includes('github.io') || url.includes('raw.githubusercontent.com') ? `${url}?t=${minute}` : url;
      const res = await fetch(target, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!res.ok) continue;
      const body = (await res.json()) as Partial<EndpointConfig>;
      const apiBase = normalizeOrigin(body.api_base);
      if (!apiBase) continue;
      const config: EndpointConfig = { ...body, api_base: apiBase };
      saveEndpoint(config);
      return { config, source: url };
    } catch {
      /* 当前源不可达则切换下一个 */
    }
  }
  return { config: cached, source: cached ? 'local_cache' : 'none' };
}
