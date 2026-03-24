export const siteConfig = {
  name: 'Monorepo App',
  description: 'Monorepo Template Application built with Next.js and NestJS',
  url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  locale: {
    default: 'en',
    available: ['en', 'vi'] as const,
  },
};
