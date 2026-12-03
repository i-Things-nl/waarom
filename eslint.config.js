import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['.claude/**', '.openrig/**', '**/node_modules/**', '**/dist/**', 'test-results/**', 'playwright-report/**', 'ontwerp/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['server/**/*.ts', 'e2e/**/*.ts', '*.config.{js,ts}', 'docs/spikes/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['web/**/*.{ts,tsx}', 'docs/spikes/*/app.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Server: alleen via de logger schrijven, zodat er nooit per ongeluk inhoud in logs komt.
    files: ['server/src/**/*.ts'],
    rules: { 'no-console': 'error' },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
);
