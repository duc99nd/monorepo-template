import type { SharedBullConfigurationFactory } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { QueueOptions } from 'bullmq';

@Injectable()
export class QueueConfigService implements SharedBullConfigurationFactory {
  constructor(@Inject(ConfigService) private readonly configService: ConfigService) {}

  createSharedConfiguration(): QueueOptions {
    const redisUrl = this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    const redisPassword = this.configService.get<string>('REDIS_PASSWORD');
    // Parse redis URL or use connection object if strictly required,
    // but bullmq usually handles passing URL to connection.
    // NestJS wrapper passes this config to BullMQ.

    // Using URL parsing for IOredis connection
    const url = new URL(redisUrl);

    return {
      connection: {
        host: url.hostname,
        port: Number(url.port) || 6379,
        password: redisPassword || url.password || undefined,
        username: url.username || undefined,
        // db: 0, // Default DB
      },
      defaultJobOptions: {
        removeOnComplete: 1000,
        removeOnFail: 5000,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    };
  }
}
