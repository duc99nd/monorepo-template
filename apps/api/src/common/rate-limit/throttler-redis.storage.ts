import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.module';

/**
 * Redis-based Sliding Window Rate Limiter
 *
 * Uses sorted sets to implement sliding window log algorithm:
 * - Each request is stored with timestamp as score
 * - Window slides by removing entries older than (now - ttl)
 * - Count remaining entries to check limit
 *
 * Advantages over Fixed Window:
 * - No burst at window boundaries
 * - Smoother rate limiting
 * - More accurate for API protection
 */
@Injectable()
export class ThrottlerRedisStorage implements ThrottlerStorage, OnModuleDestroy {
  private readonly prefix = 'throttle:';
  private readonly scriptSha: string | null = null;

  // Lua script for atomic sliding window operation
  private readonly slidingWindowScript = `
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local window = tonumber(ARGV[2])
    local limit = tonumber(ARGV[3])
    local requestId = ARGV[4]
    local blockDuration = tonumber(ARGV[5])
    
    -- Remove entries outside the window
    redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
    
    -- Count current requests in window
    local count = redis.call('ZCARD', key)
    
    -- Check if blocked
    local blockedKey = key .. ':blocked'
    local isBlocked = redis.call('EXISTS', blockedKey)
    
    if isBlocked == 1 then
      local ttl = redis.call('TTL', blockedKey)
      return {count, 1, ttl, 0}
    end
    
    -- Check limit
    if count >= limit then
      -- Block for specified duration
      redis.call('SETEX', blockedKey, blockDuration / 1000, '1')
      return {count, 1, blockDuration / 1000, 0}
    end
    
    -- Add new request
    redis.call('ZADD', key, now, requestId)
    redis.call('PEXPIRE', key, window)
    
    -- Calculate time to expiry
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    local timeToExpiry = window
    if #oldest > 0 then
      timeToExpiry = window - (now - tonumber(oldest[2]))
    end
    
    return {count + 1, 0, 0, timeToExpiry}
  `;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleDestroy() {
    // Cleanup if needed
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    _throttlerName: string
  ): Promise<ThrottlerStorageRecord> {
    const now = Date.now();
    const requestId = `${now}:${Math.random().toString(36).substring(7)}`;
    const fullKey = `${this.prefix}${key}`;

    try {
      const result = (await this.redis.eval(
        this.slidingWindowScript,
        1,
        fullKey,
        now.toString(),
        ttl.toString(),
        limit.toString(),
        requestId,
        blockDuration.toString()
      )) as [number, number, number, number];

      const [totalHits, isBlocked, blockedTtl, timeToExpiry] = result;

      return {
        totalHits,
        isBlocked: isBlocked === 1,
        timeToBlockExpire: isBlocked === 1 ? blockedTtl * 1000 : 0,
        timeToExpire: timeToExpiry,
      };
    } catch (error) {
      // Fallback: allow request if Redis fails
      console.error('Redis throttle error:', error);
      return {
        totalHits: 0,
        isBlocked: false,
        timeToBlockExpire: 0,
        timeToExpire: ttl,
      };
    }
  }
}
