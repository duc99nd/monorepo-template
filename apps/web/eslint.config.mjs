import pluginNext from '@next/eslint-plugin-next';
import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';

import { createConfig } from '../../packages/config/eslint.config.mjs';

export default [
  ...createConfig({
    react: true,
    next: true,
    plugins: {
      react: pluginReact,
      reactHooks: pluginReactHooks,
      next: pluginNext,
    },
  }),
];
