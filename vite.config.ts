import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { course } from './tools/vite-plugin-course';

export default defineConfig({
  // relative asset paths, so the built site works from any folder (GitHub Pages, a sub-path, a file server)
  base: './',
  // every page is a real file, so an unknown address is a 404 and not the start page at the wrong address
  appType: 'mpa',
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
    // many tests train the model; under load or on a slow CI runner one can pass 5 s
    testTimeout: 30_000,
  },
});
