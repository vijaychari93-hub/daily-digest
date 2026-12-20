import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Supports root hosting (Cloudflare Pages, custom domains, local preview) and subpath hosting (GitHub Pages via VITE_BASE_PATH)
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    allowedHosts: true,
  },
});
