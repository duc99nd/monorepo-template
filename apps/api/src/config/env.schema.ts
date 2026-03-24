import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),

  // Database
  DATABASE_URL: z.string().url(),

  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_TOKEN_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  JWT_EXPIRES_IN: z.string().default('7d'), // Legacy, keep for compatibility

  // CORS
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_PREFIX: z.string().default('english-learning'),
  REDIS_PASSWORD: z.string().optional(),

  // Rate Limiting
  RATE_LIMIT_TTL: z.coerce.number().default(60),
  RATE_LIMIT_DEFAULT: z.coerce.number().default(100),
  RATE_LIMIT_AUTHENTICATED: z.coerce.number().default(1000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_AUTH_LOGIN: z.coerce.number().default(5),
  RATE_LIMIT_AUTH_REGISTER: z.coerce.number().default(3),
  RATE_LIMIT_AUTH_REFRESH: z.coerce.number().default(20),
  RATE_LIMIT_GENERAL: z.coerce.number().default(100),

  // CSRF
  CSRF_SECRET: z.string().min(32).default('csrf-secret-key'),
  CSRF_COOKIE_NAME: z.string().default('_csrf'),
  CSRF_TOKEN_HEADER: z.string().default('X-CSRF-Token'),
  CSRF_EXPIRES_IN: z.coerce.number().default(86400),

  // Password Policy
  PASSWORD_MIN_LENGTH_DEV: z.coerce.number().default(6),
  PASSWORD_MIN_LENGTH_PROD: z.coerce.number().default(12),

  // Captcha
  CAPTCHA_ENABLED: z.enum(['true', 'false']).default('false'),
  CAPTCHA_PROVIDER: z.enum(['recaptcha', 'hcaptcha', 'none']).default('none'),
  CAPTCHA_SECRET_KEY: z.string().optional(),
  CAPTCHA_SITE_KEY: z.string().optional(),
  CAPTCHA_VERIFY_URL: z.string().default('https://www.google.com/recaptcha/api/siteverify'),

  // Security Headers
  HELMET_ENABLED: z.enum(['true', 'false']).default('true'),
  CSP_ENABLED: z.enum(['true', 'false']).default('true'),
  STRICT_TRANSPORT_SECURITY: z.enum(['true', 'false']).default('false'),

  // Audit Logging
  AUDIT_LOG_ENABLED: z.enum(['true', 'false']).default('true'),
  AUDIT_LOG_SENSITIVE_OPERATIONS: z.enum(['true', 'false']).default('true'),

  // Frontend
  NEXT_PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  NEXT_PUBLIC_RECAPTCHA_SITE_KEY: z.string().optional(),

  // LanguageTool
  LANGUAGETOOL_URL: z.string().default('http://localhost:8010'),

  // Storage
  STORAGE_TYPE: z.enum(['local', 'cloudinary']).default('local'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  // NextAuth (future)
  NEXTAUTH_SECRET: z.string().optional(),
  NEXTAUTH_URL: z.string().optional(),

  // Logging
  SENTRY_DSN: z.string().optional(),

  // Docker
  DOCKER_REGISTRY: z.string().default(''),
  TAG: z.string().default('latest'),

  // Web Push (VAPID)
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:admin@monorepo.com'),
});

export type EnvConfig = z.infer<typeof envSchema>;
