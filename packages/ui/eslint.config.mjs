import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';

import { createConfig } from '../config/eslint.config.mjs';

export default [
  ...createConfig({
    react: true,
    plugins: {
      react: pluginReact,
      reactHooks: pluginReactHooks,
    },
  }),
];
