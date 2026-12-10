import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  ...(process.env.PAGES_BASE ? { base: process.env.PAGES_BASE } : {}),
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
