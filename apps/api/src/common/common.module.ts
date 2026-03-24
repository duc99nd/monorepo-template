import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ActivityService } from './activity.service';
import { CacheService } from './cache.service';
import { CsrfController } from './controllers/csrf.controller';
import { httpExceptionFilterProviders } from './filters';
import { AuditMiddleware } from './middleware/audit.middleware';
import { CsrfMiddleware } from './middleware/csrf.middleware';
import { LoggerMiddleware } from './middleware/logger.middleware';
import { SecurityHeadersMiddleware } from './middleware/security-headers.middleware';
import { XssMiddleware } from './middleware/xss.middleware';
import { RateLimitService } from './rate-limit.service';
import { AuditService } from './services/audit.service';
import { CaptchaService } from './services/captcha.service';
import { CsrfService } from './services/csrf.service';
import { RedisService } from './services/redis.service';

@Global()
@Module({
  imports: [ConfigModule],
  controllers: [CsrfController],
  providers: [
    CsrfService,
    CaptchaService,
    RedisService,
    RateLimitService,
    AuditService,
    ActivityService,
    CacheService,
    LoggerMiddleware,
    CsrfMiddleware,
    XssMiddleware,
    SecurityHeadersMiddleware,
    AuditMiddleware,
    ...httpExceptionFilterProviders,
  ],
  exports: [
    CsrfService,
    CaptchaService,
    RedisService,
    AuditService,
    ActivityService,
    CacheService,
    RateLimitService,
  ],
})
export class CommonModule {}
