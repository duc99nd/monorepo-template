# Monorepo Template

A full-stack monorepo template built with **Next.js** + **NestJS** using **Turborepo** and **Bun**.

## Tech Stack

- **Frontend**: Next.js 15, React 19, TailwindCSS, shadcn/ui, Framer Motion
- **Backend**: NestJS 11, Prisma, PostgreSQL, Redis
- **Monorepo**: Turborepo, Bun workspaces
- **Testing**: Vitest, Playwright
- **Linting**: ESLint, Prettier
- **CI/CD**: Docker, Docker Compose

## Project Structure

```
├── apps/
│   ├── api/          # NestJS backend API
│   └── web/          # Next.js frontend
├── packages/
│   ├── config/       # Shared configs (tsconfig, eslint, prettier, tailwind)
│   ├── database/     # Prisma schema & client
│   ├── types/        # Shared TypeScript types
│   └── ui/           # shadcn/ui component library
├── docker-compose.yml
├── turbo.json
└── package.json
```

## Getting Started

### Prerequisites

- Node.js >= 22
- Bun >= 1.3
- Docker & Docker Compose (for Postgres + Redis)

### Setup

```bash
# Install dependencies
bun install

# Start database & Redis
docker compose up postgres redis -d

# Copy environment files
cp .env.example .env

# Generate Prisma client
bun run db:generate

# Run migrations
bun run db:migrate

# Seed database
bun run db:seed

# Start development
bun run dev
```

### Available Scripts

| Command               | Description                    |
| --------------------- | ------------------------------ |
| `bun run dev`         | Start all apps in dev mode     |
| `bun run build`       | Build all apps                 |
| `bun run lint`        | Lint all packages              |
| `bun run format`      | Format all files with Prettier |
| `bun run check`       | Run ESLint + Prettier check    |
| `bun run test`        | Run all tests                  |
| `bun run type-check`  | Type-check all packages        |
| `bun run db:generate` | Generate Prisma client         |
| `bun run db:migrate`  | Run database migrations        |
| `bun run db:studio`   | Open Prisma Studio             |
| `bun run storybook`   | Start Storybook                |

## Features

- 🔐 **Authentication**: JWT-based with refresh tokens, OAuth (Google)
- 📧 **Email**: Resend integration
- 🔔 **Notifications**: In-app + Push notifications (Web Push/VAPID)
- 🛡️ **Security**: CSRF, rate limiting, XSS protection, security headers
- 📊 **Caching**: Redis-based caching and rate limiting
- 📦 **Queue**: BullMQ job processing
- 🏗️ **API**: Swagger docs, API versioning, validation
- 🌐 **i18n**: Multi-language support (EN/VI)
- 🎨 **UI**: shadcn/ui components with Storybook
- 🐳 **Docker**: Dev & production Docker Compose configs

## License

[MIT](LICENSE)
