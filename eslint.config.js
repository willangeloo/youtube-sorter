import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-demo', 'coverage', 'src-tauri/target', 'src-tauri/gen', 'test-results', 'playwright-report', 'qa'] },
  js.configs.recommended,
  tseslint.configs.strict,
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: { console: 'readonly', process: 'readonly', localStorage: 'readonly' } } },
  {
    // N8: the core must run anywhere, so no desktop, interface or browser-window code.
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['@tauri-apps/*', 'preact*', '../ui', '../ui/*', '../platform', '../platform/*', '../strings', '../strings/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'fetch', 'navigator'],
    },
  },
  {
    // N12: every user-facing text lives in src/strings.
    files: ['src/ui/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXText[value=/[A-Za-z]/]', message: 'Put this text in src/strings/en.ts.' },
        {
          selector: 'JSXAttribute[name.name=/^(aria-label|title|placeholder|alt)$/] > Literal[value=/[A-Za-z]/]',
          message: 'Put this text in src/strings/en.ts.',
        },
      ],
    },
  },
);
