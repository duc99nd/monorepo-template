import { useTranslations } from 'next-intl';

export default function HomePage() {
  const t = useTranslations('common');

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="text-center space-y-6">
        <h1 className="text-4xl font-bold tracking-tight">{t('appName')}</h1>
        <p className="text-lg text-muted-foreground max-w-md">
          Welcome to the Monorepo Template. This is a starting point for building full-stack
          applications with Next.js and NestJS.
        </p>
        <div className="flex gap-4 justify-center">
          <a
            href="/en/login"
            className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Get Started
          </a>
        </div>
      </div>
    </main>
  );
}
