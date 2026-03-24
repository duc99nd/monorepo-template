import { createConfig } from '../../packages/config/eslint.config.mjs';

export default [
  ...createConfig({
    nest: true,
  }),
];
