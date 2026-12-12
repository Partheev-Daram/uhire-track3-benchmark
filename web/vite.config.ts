import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** NDA data: the production build may only talk to its own origin. */
const csp = (): Plugin => ({
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'",
      },
    },
  ],
});

export default defineConfig({
  // GitHub Pages serves this project from /uhire-track3-benchmark/ rather than /.
  base: process.env.GITHUB_ACTIONS ? '/uhire-track3-benchmark/' : '/',
  plugins: [react(), csp()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // ../data/competitors.json is imported directly (single source of truth, never copied).
    fs: { allow: ['.', '../data'] },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    chunkSizeWarningLimit: 1300,
  },
});
