import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { RATE_LIMIT_KEY, type RateLimitOptions } from '../decorators/rate-limit.decorator';
import { RedisService } from '../services/redis.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    @Inject(Reflector) private reflector: Reflector,
    @Inject(RedisService) private redisService: RedisService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rateLimitOptions = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!rateLimitOptions) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();

    // Determine limit based on options or environment defaults
    const _configService = this.reflector.get('ConfigService', context.getClass());
    // @ts-ignore
    const isAuthenticated = request.user !== undefined;

    const limit = rateLimitOptions.limit ?? (isAuthenticated ? 1000 : 100);
    const window = rateLimitOptions.window ?? 60000;

    // Create rate limit key
    const keyPrefix = rateLimitOptions.keyPrefix || 'api';
    const identifier = this.getIdentifier(request);
    const key = `ratelimit:${keyPrefix}:${identifier}`;

    const ttlSeconds = Math.ceil(window / 1000);

    const current = await this.redisService.incrementWithTtl(key, ttlSeconds);

    if (current > limit) {
      throw new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS);
    }

    // Add rate limit headers to response
    const response = context.switchToHttp().getResponse();
    response.setHeader('X-RateLimit-Limit', limit);
    response.setHeader('X-RateLimit-Remaining', Math.max(0, limit - current));
    response.setHeader('X-RateLimit-Reset', Date.now() + window);

    return true;
  }

  private getIdentifier(request: Request): string {
    // @ts-ignore
    if (request.user?.id) {
      // @ts-ignore
      return `user:${request.user.id}`;
    }

    const ip =
      request.ip ||
      // @ts-ignore
      request.socket.remoteAddress ||
      (request.headers['x-forwarded-for'] as string) ||
      'unknown';

    return `ip:${ip}`;
  }
}
