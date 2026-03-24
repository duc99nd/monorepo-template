import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@monorepo/ui', '@monorepo/types'],
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
  turbopack: {},
};

const config = withNextIntl(nextConfig);

// Patch to fix deprecation warning caused by next-intl injecting experimental.turbo
// Next.js 15 moved experimental.turbo to top-level turbopack
if (config.experimental?.turbo) {
  config.turbopack = {
    ...config.turbopack,
    ...config.experimental.turbo,
  };
  // @ts-ignore: Deleting deprecated property
  config.experimental.turbo = undefined;
}

export default config;
