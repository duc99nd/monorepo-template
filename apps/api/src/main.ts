import 'reflect-metadata'; // Required for decorators
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters';
import { SecurityHeadersMiddleware } from './common/middleware/security-headers.middleware';
import { XssMiddleware } from './common/middleware/xss.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  /**
   * Compression Middleware Configuration
   *
   * Applies gzip compression to HTTP responses to reduce bandwidth usage
   * and improve application performance.
   *
   * Configuration rationale:
   * - threshold: 1024 bytes (1KB)
   *   Only compress responses larger than 1KB. Smaller responses may actually
   *   become larger after compression due to gzip overhead, and compression
   *   cost outweighs the benefit.
   *
   * - level: 6 (default zlib compression level)
   *   Balanced trade-off between compression ratio and CPU usage:
   *   - Levels 1-3: Fast but lower compression
   *   - Level 6: Good compression with reasonable CPU cost
   *   - Levels 7-9: Better compression but significantly more CPU intensive
   *   For most web applications, level 6 provides optimal performance.
   *
   * - filter: Custom filter function
   *   Allows clients to opt-out of compression by sending 'x-no-compression'
   *   header. Useful for debugging or when dealing with clients that have
   *   issues with compressed responses.
   *   Falls back to compression's default filter which checks Content-Type
   *   and only compresses compressible types (text/html, application/json, etc.)
   *
   * Performance impact:
   * - Expected bandwidth reduction: 60-80% for JSON/text responses
   * - CPU overhead: Minimal with level 6 on modern hardware
   * - Latency: Slight increase (~5-10ms) but offset by faster transmission
   *
   * Alternative considered:
   * - Brotli compression: Better compression ratio but higher CPU cost
   *   and requires modern clients. Not implemented to maintain compatibility
   *   with older browsers/clients.
   */
  app.use(
    compression({
      threshold: 1024,
      level: 6,
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }

        return compression.filter(req, res);
      },
    })
  );

  // Parse cookies (required for CSRF)
  app.use(cookieParser());

  // Apply security middleware first
  app.use(new SecurityHeadersMiddleware().use.bind(new SecurityHeadersMiddleware()));
  app.use(new XssMiddleware().use.bind(new XssMiddleware()));

  // Enable CORS with credentials
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Authorization,X-CSRF-Token',
  });

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      // whitelist: true,
      // forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.setGlobalPrefix('api');

  // API Versioning (URI-based: /api/v1/...)
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  const config = new DocumentBuilder()
    .setTitle('Monorepo API')
    .setDescription('API documentation for Monorepo Platform')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('_csrf')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  const logger = app.get(Logger);
  logger.log(`🚀 Application is running on: http://localhost:${port}`);
  logger.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
}
bootstrap();
