import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

// 开发/手机局域网预览默认代理到 RetroSyn 后端
const devApiTarget = process.env.DEV_API_TARGET || 'http://127.0.0.1:3100';
const apiProxy = {
  target: devApiTarget,
  changeOrigin: true,
  configure(proxy: { on: (event: string, handler: (req: { setHeader: (k: string, v: string) => void }) => void) => void }) {
    proxy.on('proxyReq', proxyReq => {
      proxyReq.setHeader('origin', new URL(devApiTarget).origin);
    });
  }
};

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? process.env.VITE_BASE || '/retrosyn/' : '/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': apiProxy
    }
  },
  preview: {
    host: '0.0.0.0',
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': apiProxy
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
}));
