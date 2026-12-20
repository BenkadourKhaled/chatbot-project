import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Bundle analysis is opt-in and never shipped: `npm run build:analyze`.
  const analyze = mode === 'analyze';

  return {
    plugins: [
      react(),
      analyze &&
        visualizer({
          filename: 'docs/performance/bundle-report.html',
          template: 'treemap',
          gzipSize: true,
          brotliSize: true,
          open: false,
        }),
      analyze &&
        visualizer({
          filename: 'docs/performance/bundle-stats.json',
          template: 'raw-data',
          gzipSize: true,
          open: false,
        }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        // Forward the API to the Spring Boot backend (dev only).
        // `API_PROXY_TARGET` lets a harness target another local instance
        // (e.g. an acceptance build on :8087) without editing this file.
        '/api': {
          target: process.env.API_PROXY_TARGET ?? 'http://localhost:8086',
          changeOrigin: true,
        },
      },
    },
    preview: {
      proxy: {
        // Same proxy for `vite preview`, so a production build can be tested
        // locally against the real backend (same `API_PROXY_TARGET` override).
        '/api': {
          target: process.env.API_PROXY_TARGET ?? 'http://localhost:8086',
          changeOrigin: true,
        },
      },
    },
    build: {
      // Agency PCs can be old (roughly Chromium 79 / Firefox 78 ESR / Safari 13).
      // No modern built-in API is used, so no polyfill is pulled in — esbuild
      // only down-levels syntax (optional chaining, nullish coalescing, …).
      target: ['chrome79', 'edge79', 'firefox78', 'safari13'],
      // Split vendors into long-lived chunks so shipping an app change does not
      // invalidate the framework cache for every agent.
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return 'react';
            }
            // Packages reached ONLY through a dynamic import() must stay with
            // their dynamic chunk. Grouping them into `vendor` would make the
            // entry preload them and silently undo the code-splitting.
            if (/[\\/]node_modules[\\/]zod[\\/]/.test(id)) return 'zod';
            if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) return 'virtual';
            return 'vendor';
          },
        },
      },
    },
    optimizeDeps: {
      // Pre-bundle the icon set. Without this the dev server serves one request
      // per icon (hundreds of ESM files) on every cold start.
      include: ['lucide-react'],
    },
  };
});
