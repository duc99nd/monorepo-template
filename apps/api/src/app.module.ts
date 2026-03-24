import type { IncomingMessage } from 'node:http';
import { type MiddlewareConsumer, Module, type NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CacheModule } from './common/cache/cache.module';
import { CommonModule } from './common/common.module';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { AuditMiddleware } from './common/middleware/audit.middleware';
import { CsrfMiddleware } from './common/middleware/csrf.middleware';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { QueueModule } from './common/queue/queue.module';
import { ThrottlerRedisStorage } from './common/rate-limit/throttler-redis.storage';
import { REDIS_CLIENT, RedisModule } from './common/redis/redis.module';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { EventsModule } from './events/events.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PushModule } from './push/push.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    AppConfigModule,
    RedisModule,
    // Rate limiting with Redis Sliding Window storage
    ThrottlerModule.forRootAsync({
      imports: [RedisModule],
      inject: [REDIS_CLIENT],
      useFactory: (redis: typeof import('ioredis').default.prototype) => {
        const storage = new ThrottlerRedisStorage(redis);
        return {
          throttlers: [
            { name: 'short', ttl: 1000, limit: 5 }, // 5 requests/second
            { name: 'medium', ttl: 10000, limit: 30 }, // 30 requests/10 seconds
            { name: 'long', ttl: 60000, limit: 150 }, // 150 requests/minute
          ],
          storage,
        };
      },
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get('NODE_ENV') !== 'production' ? 'info' : 'info',
          transport:
            config.get('NODE_ENV') !== 'production' ? { target: 'pino-pretty' } : undefined,
          autoLogging: false,
          serializers: {
            req: (req: IncomingMessage) => ({
              id: req.id,
              method: req.method,
              url: req.url,
            }),
          },
        },
      }),
    }),

    CommonModule,
    CacheModule,
    QueueModule,
    HealthModule,
    EventsModule,
    DatabaseModule,
    UsersModule,
    AuthModule,
    StorageModule,
    NotificationsModule,
    PushModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    ThrottlerRedisStorage,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TimeoutInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Apply logging and audit for all routes
    consumer
      .apply(LoggerMiddleware, AuditMiddleware)
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });

    // Apply CSRF for state-changing routes, excluding public/stateless endpoints
    consumer
      .apply(CsrfMiddleware)
      .exclude(
        'health',
        'health/(.*)',
        'api/docs',
        'api/docs/(.*)',
        'common/csrf-token',
        'common/captcha-info'
      )
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
