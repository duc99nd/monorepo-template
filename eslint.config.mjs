import { createConfig } from './packages/config/eslint.config.mjs';

export default [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'dist/**',
      'coverage/**',
      '.turbo/**',
      '*.lock',
      'bun.lock',
      'packages/database/src/schemas/index.ts',
      'packages/database/scripts/**',
    ],
  },
  ...createConfig(),
];
