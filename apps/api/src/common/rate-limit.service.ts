import { Inject, Injectable } from '@nestjs/common';
import { CacheService } from './cache.service';

interface RateLimitState {
  count: number;
  expiresAt: number; // epoch ms
}

@Injectable()
export class RateLimitService {
  constructor(@Inject(CacheService) private readonly cache: CacheService) {}

  private key(scope: string, id: string, date: string) {
    return `rate:${scope}:${id}:${date}`;
  }

  private msUntilEndOfDay(): number {
    const now = new Date();
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return end.getTime() - now.getTime();
  }

  checkAndIncrement(scope: string, id: string, limit: number) {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const k = this.key(scope, id, today);
    const ttl = this.msUntilEndOfDay();

    const state = this.cache.get<RateLimitState>(k) || { count: 0, expiresAt: Date.now() + ttl };
    state.count += 1;
    this.cache.set(k, state, ttl);

    const allowed = state.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - state.count),
      resetAt: new Date(state.expiresAt).toISOString(),
    } as const;
  }
}
