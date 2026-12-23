import { defineConfig } from 'vitest/config';
import { fixtureYouTube } from './vite-fixtures.ts';

export default defineConfig(({ mode }) => ({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  preview: { port: 1421, strictPort: true },
  plugins: mode === 'demo' ? [fixtureYouTube()] : [],
  build: { target: 'es2022' },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    coverage: { include: ['src/core/**/*.ts'], reporter: ['text', 'html', 'json-summary'] },
  },
}));
