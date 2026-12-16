import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { course } from './tools/vite-plugin-course';

export default defineConfig({
  // relative asset paths, so the built site works from any folder (GitHub Pages, a sub-path, a file server)
  base: './',
  plugins: [course()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
