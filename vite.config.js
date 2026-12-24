import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), studio: resolve(__dirname, 'studio/index.html') } }, chunkSizeWarningLimit: 1500 },
  server: { host: '127.0.0.1', port: 5288 },
  preview: { host: '127.0.0.1', port: 5289 },
});
