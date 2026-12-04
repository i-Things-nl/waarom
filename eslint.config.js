import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['.claude/**', '.openrig/**', '**/node_modules/**', '**/dist/**', '**/dist-test/**', 'test-results/**', 'playwright-report/**', 'ontwerp/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['server/**/*.ts', 'e2e/**/*.ts', '*.config.{js,ts}', 'docs/spikes/**/*.mjs', 'deploy/**/*.mjs'],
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
    // Een GezinId ontstaat alleen in de opslag (database) en de auth-laag (sessie, apparaattoken);
    // nooit uit een verzoek. Elders is `as GezinId` een fout.
    files: ['server/src/**/*.ts'],
    ignores: ['server/src/opslag/**', 'server/src/auth/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "TSAsExpression > TSTypeReference[typeName.name='GezinId']",
          message: 'Een GezinId komt alleen uit de sessie of het apparaattoken (auth/) of de opslag.',
        },
      ],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
);
