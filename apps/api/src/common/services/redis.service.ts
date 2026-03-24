import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private redis: Redis;
  private readonly prefix: string;

  constructor(@Inject(ConfigService) private configService: ConfigService) {
    this.prefix = this.configService.get<string>('REDIS_PREFIX') || 'english-learning';
    const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    const redisPassword = this.configService.get<string>('REDIS_PASSWORD');

    this.redis = new Redis(redisUrl, {
      password: redisPassword || undefined,
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });
  }

  async onModuleInit() {
    await this.redis.connect();
    await this.redis.ping();
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  async ping(): Promise<string> {
    return this.redis.ping();
  }

  private key(...parts: string[]): string {
    return [this.prefix, ...parts].join(':');
  }

  async get<T>(key: string): Promise<T | null> {
    const data = await this.redis.get(this.key(key));
    return data ? JSON.parse(data) : null;
  }

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    const namespacedKey = this.key(key);
    const data = JSON.stringify(value);
    if (ttl) {
      await this.redis.setex(namespacedKey, ttl, data);
    } else {
      await this.redis.set(namespacedKey, data);
    }
  }

  async del(key: string): Promise<void> {
    await this.redis.del(this.key(key));
  }

  async increment(key: string): Promise<number> {
    return this.redis.incr(this.key(key));
  }

  async incrementWithTtl(key: string, ttl: number): Promise<number> {
    const namespacedKey = this.key(key);
    const lua = `
      local current = redis.call('INCR', KEYS[1])
      if current == 1 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
      end
      return current
    `;

    const result = await this.redis.eval(lua, 1, namespacedKey, ttl);
    return result as number;
  }

  async expire(key: string, ttl: number): Promise<void> {
    await this.redis.expire(this.key(key), ttl);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.redis.exists(this.key(key));
    return result === 1;
  }
}
