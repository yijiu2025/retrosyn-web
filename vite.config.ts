import { defineConfig, loadEnv, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const ENDPOINT_URLS = [
  'https://yijiu2025.github.io/retrosyn-infer/endpoint.json',
  'https://raw.githubusercontent.com/yijiu2025/retrosyn-infer/main/docs/public/endpoint.json',
  'https://cdn.jsdelivr.net/gh/yijiu2025/retrosyn-infer@main/docs/public/endpoint.json',
  'https://yijiu2025.github.io/retrosyn/endpoint.json'
];
const FALLBACK_API_BASE = 'http://103.236.82.211:5005';

function validOrigin(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const p = new URL(url.trim());
    if (!['http:', 'https:'].includes(p.protocol) || p.username || p.password || p.pathname !== '/' || p.search || p.hash) return null;
    return p.origin;
  } catch {
    return null;
  }
}

// 开发/手机局域网预览代理到云端 RetroSyn 后端，浏览器看到的是同源 localhost:5180，
// 登录 Cookie（sid_retrosyn）才能正常保存与携带。
// 启动时从固定公开地址读取最新 api_base；DEV_API_TARGET 可强制覆盖为本地后端。
async function resolveDevApiTarget(): Promise<string> {
  if (process.env.DEV_API_TARGET) return process.env.DEV_API_TARGET;
  const minute = Math.floor(Date.now() / 60000);
  for (const url of ENDPOINT_URLS) {
    try {
      const target = url.includes('github.io') || url.includes('raw.githubusercontent.com') ? `${url}?t=${minute}` : url;
      const res = await fetch(target, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
      if (!res.ok) continue;
      const base = validOrigin(((await res.json()) as { api_base?: string }).api_base);
      if (base) return base;
    } catch {
      /* 当前源不可达则切换下一个 */
    }
  }
  return FALLBACK_API_BASE;
}
function buildLocalInferProxy(target: string, token: string) {
  return {
    target,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/local-infer/, ''),
    configure(proxy: any) {
      if (token) {
        proxy.on('proxyReq', (proxyReq: any) => {
          proxyReq.setHeader('authorization', `Bearer ${token}`);
        });
      }
    }
  };
}
function buildApiProxy(devApiTarget: string) {
  return {
    target: devApiTarget,
    changeOrigin: true,
    configure(proxy: any) {
      proxy.on('proxyReq', (proxyReq: any) => {
        proxyReq.setHeader('origin', new URL(devApiTarget).origin);
      });
      proxy.on('proxyRes', (proxyRes: any) => {
        // 本地 HTTP 代理下剥离 HSTS / CSP 的 upgrade-insecure-requests，避免 localhost 资源被强制升级到 HTTPS
        delete proxyRes.headers['strict-transport-security'];
        delete proxyRes.headers['content-security-policy'];
      });
    }
  };
}

/** oauth21 打包产物：SPA history 深链回退 + 生产 base 同步 */
function oauth21Plugin(base: string): Plugin {
  let outDir = 'dist';
  const rewrite = (req: any, _res: any, next: () => void) => {
    const url = String(req.url || '');
    const qIndex = url.indexOf('?');
    const path = qIndex >= 0 ? url.slice(0, qIndex) : url;
    const query = qIndex >= 0 ? url.slice(qIndex) : '';
    if (path.startsWith('/oauth21/') && !path.startsWith('/oauth21/assets/') && !/\.[a-zA-Z0-9]+$/.test(path)) {
      req.url = '/oauth21/index.html' + query;
    }
    next();
  };
  return {
    name: 'retrosyn-oauth21',
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (base === '/') return;
      const html = resolve(outDir, 'oauth21/index.html');
      if (!existsSync(html)) return;
      writeFileSync(
        html,
        readFileSync(html, 'utf8').replace(
          '<base href="/oauth21/" />',
          `<base href="${base}oauth21/" />`
        )
      );
    }
  };
}

export default defineConfig(async ({ mode }) => {
  const devApiTarget = await resolveDevApiTarget();
  const env = loadEnv(mode, process.cwd(), '');
  const base = mode === 'production' ? process.env.VITE_BASE || '/retrosyn/' : '/';
  const localInferProxy = buildLocalInferProxy(
    env.RETROSIN_LOCAL_INFER_URL || 'http://127.0.0.1:8001',
    env.RETROSIN_LOCAL_INFER_TOKEN || ''
  );
  return {
    base,
    plugins: [vue(), oauth21Plugin(base)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    optimizeDeps: {
      // 大依赖预打包期间不阻塞 dev 请求
      holdUntilCrawlEnd: false
    },
    server: {
      host: '0.0.0.0',
      port: 5180,
      strictPort: true,
      proxy: {
        '/api': buildApiProxy(devApiTarget),
        '/local-infer': localInferProxy
      }
    },
    preview: {
      host: '0.0.0.0',
      port: 5180,
      strictPort: true,
      proxy: {
        '/api': buildApiProxy(devApiTarget),
        '/local-infer': localInferProxy
      }
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true
    }
  };
});
