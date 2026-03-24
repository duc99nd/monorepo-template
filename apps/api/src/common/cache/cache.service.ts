import { REDIS_CLIENT } from '@/common/redis/redis.module';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';

@Injectable()
export class CacheService implements OnModuleInit {
  private readonly prefix = 'cache:';
  private enabled = true;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleInit() {
    try {
      await this.redis.ping();
    } catch {
      this.enabled = false;
    }
  }

  private getKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.enabled) return null;
    try {
      const data = await this.redis.get(this.getKey(key));
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds = 300): Promise<void> {
    if (!this.enabled) return;
    try {
      await this.redis.setex(this.getKey(key), ttlSeconds, JSON.stringify(value));
    } catch {
      // Silently fail
    }
  }

  async del(key: string): Promise<void> {
    if (!this.enabled) return;
    try {
      await this.redis.del(this.getKey(key));
    } catch {
      // Silently fail
    }
  }

  async delPattern(pattern: string): Promise<void> {
    if (!this.enabled) return;
    try {
      const keys = await this.redis.keys(this.getKey(pattern));
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch {
      // Silently fail
    }
  }
}
