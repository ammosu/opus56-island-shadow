import { defineConfig } from 'vite';
export default defineConfig({ base: './',
  server: { host: '127.0.0.1', port: 5248, strictPort: true, watch: { ignored: ['**/shots/**', '**/logs/**', '**/guides/**', '**/out/**'] } },
  preview: { host: '127.0.0.1', port: 5249, strictPort: true }, build: { chunkSizeWarningLimit: 3000 } });
