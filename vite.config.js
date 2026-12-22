import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 5200, strictPort: true },
});
