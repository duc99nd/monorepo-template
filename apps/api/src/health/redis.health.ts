import { RedisService } from '@/common/services/redis.service';
import { Injectable } from '@nestjs/common';
import { HealthCheckError, HealthIndicator, type HealthIndicatorResult } from '@nestjs/terminus';

// Force usage as value to prevent auto-convert to type import
const _forceValue = RedisService;

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(private readonly redisService: RedisService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const _isConnected = await this.redisService.ping();
      // ping() usually returns 'PONG' or void/true depending on implementation.
      // If it throws, it's unhealthy.

      return this.getStatus(key, true, { message: 'Redis is healthy' });
    } catch (error) {
      throw new HealthCheckError(
        'Redis check failed',
        this.getStatus(key, false, {
          message: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
}
