import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import * as fc from 'fast-check';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Mock the StorageService and other dependencies before importing AppModule
vi.mock('@/storage/storage.service', () => ({
  StorageService: vi.fn().mockImplementation(() => ({
    upload: vi.fn(),
    delete: vi.fn(),
    getUrl: vi.fn(),
  })),
}));

vi.mock('@/modules/queues/producers/mail.producer', () => ({
  MailProducer: vi.fn().mockImplementation(() => ({
    sendMail: vi.fn(),
  })),
}));

// Mock ConfigModule to skip environment validation
vi.mock('@nestjs/config', () => ({
  ConfigModule: vi.fn().mockImplementation(() => ({
    register: vi.fn(),
    registerAsync: vi.fn(),
  })),
  ConfigService: vi.fn().mockImplementation(() => ({
    get: vi.fn((key: string) => {
      const defaults: Record<string, string | number> = {
        NODE_ENV: 'test',
        PORT: 3000,
      };
      return defaults[key];
    }),
  })),
}));

// Now import AppModule after mocks are set up
import { AppModule } from '@/app.module';

/**
 * Property 1: Health Check Endpoint Availability
 * For any running NestJS_API instance, a GET request to `/health` endpoint
 * SHALL return HTTP status 200 with a valid response body.
 * Validates: Requirements 3.6
 */
describe('Health Check Property Tests', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  /**
   * Feature: project-setup, Property 1: Health Check Endpoint Availability
   * For any running API instance, GET /health returns 200 with status: 'ok'
   * Validates: Requirements 3.6
   */
  it('should always return 200 with status ok for health check', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constant(null), async () => {
        const response = await request(app.getHttpServer()).get('/health').expect(200);

        expect(response.body).toHaveProperty('status', 'ok');
      }),
      { numRuns: 100 }
    );
  });
});
