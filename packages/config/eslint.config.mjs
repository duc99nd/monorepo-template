import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import pluginSimpleImportSort from 'eslint-plugin-simple-import-sort';
import pluginUnusedImports from 'eslint-plugin-unused-imports';
import tseslint from 'typescript-eslint';

/**
 * Shared ESLint flat config factory.
 * @param {Object} options
 * @param {boolean} [options.react] - Enable React + React Hooks rules
 * @param {boolean} [options.next] - Enable Next.js rules (implies react)
 * @param {boolean} [options.nest] - Enable NestJS-friendly rules
 * @param {Object} [options.plugins] - Pre-imported plugins to avoid dynamic imports
 * @param {Object} [options.plugins.react] - eslint-plugin-react default export
 * @param {Object} [options.plugins.reactHooks] - eslint-plugin-react-hooks default export
 * @param {Object} [options.plugins.next] - @next/eslint-plugin-next default export
 * @returns {import('eslint').Linter.Config[]}
 */
export function createConfig(options = {}) {
  const { react = false, next = false, nest = false, plugins = {} } = options;

  /** @type {import('eslint').Linter.Config[]} */
  const configs = [
    // ── Base ──
    js.configs.recommended,
    ...tseslint.configs.recommended,

    // ── Import sorting & unused imports ──
    {
      plugins: {
        'simple-import-sort': pluginSimpleImportSort,
        'unused-imports': pluginUnusedImports,
      },
      rules: {
        'simple-import-sort/imports': 'warn',
        'simple-import-sort/exports': 'warn',
        'unused-imports/no-unused-imports': 'warn',
        'unused-imports/no-unused-vars': [
          'warn',
          { vars: 'all', varsIgnorePattern: '^_', args: 'after-used', argsIgnorePattern: '^_' },
        ],
      },
    },

    // ── Shared rules (mirrors Biome config) ──
    {
      rules: {
        // correctness
        '@typescript-eslint/no-unused-vars': [
          'warn',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],

        // suspicious
        '@typescript-eslint/no-explicit-any': 'error',
        eqeqeq: ['error', 'always'],
        'no-empty': 'warn',
        'no-console': ['warn', { allow: ['error', 'warn', 'info'] }],

        // style
        'prefer-const': 'error',
        'no-param-reassign': 'error',
        'prefer-template': 'warn',
        '@typescript-eslint/no-non-null-assertion': 'warn',

        // complexity
        'prefer-spread': 'warn',
        'no-restricted-syntax': [
          'warn',
          {
            selector: 'CallExpression[callee.property.name="forEach"]',
            message: 'Prefer for...of over .forEach()',
          },
        ],
      },
    },
  ];

  // ── React ──
  if (react || next) {
    const reactPlugin = plugins.react;
    const reactHooksPlugin = plugins.reactHooks;

    if (!reactPlugin || !reactHooksPlugin) {
      throw new Error(
        'React plugins are required. Pass them via options.plugins.react and options.plugins.reactHooks'
      );
    }

    configs.push(reactPlugin.configs.flat.recommended, reactPlugin.configs.flat['jsx-runtime'], {
      plugins: {
        'react-hooks': reactHooksPlugin,
      },
      rules: {
        'react-hooks/rules-of-hooks': 'error',
        'react-hooks/exhaustive-deps': 'warn',
        'react/no-children-prop': 'error',
        'react/jsx-key': 'error',
        'react/no-danger': 'warn',
        'react/self-closing-comp': 'warn',
      },
      settings: {
        react: { version: 'detect' },
      },
    });
  }

  // ── Next.js ──
  if (next) {
    const nextPlugin = plugins.next;

    if (!nextPlugin) {
      throw new Error('Next.js plugin required. Pass it via options.plugins.next');
    }

    configs.push({
      plugins: { '@next/next': nextPlugin },
      rules: {
        ...nextPlugin.configs.recommended.rules,
        ...nextPlugin.configs['core-web-vitals'].rules,
      },
    });
  }

  // ── NestJS ──
  if (nest) {
    configs.push({
      rules: {
        // NestJS uses empty constructors for DI, empty classes for DTOs
        'no-empty': 'off',
        '@typescript-eslint/no-empty-function': 'off',
        // Decorators make param-reassign noisy
        'no-param-reassign': 'off',
      },
    });
  }

  // Prettier must be last to disable conflicting rules
  configs.push(eslintConfigPrettier);

  return configs;
}
