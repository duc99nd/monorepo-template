import { PrismaClient } from '@monorepo/database';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import { RefreshTokenService } from './refresh-token.service';

const mockConfigService = {
  get: vi.fn((key: string) => {
    if (key === 'JWT_REFRESH_TOKEN_EXPIRES_IN') return '7d';
    return null;
  }),
} as Partial<ConfigService>;

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
  let prisma: PrismaClient;

  const mockPrisma = {
    refreshToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  const mockJwtService = {
    sign: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenService,
        {
          provide: PrismaClient,
          useValue: mockPrisma,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<RefreshTokenService>(RefreshTokenService);
    prisma = module.get<PrismaClient>(PrismaClient);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should generate a refresh token', async () => {
    const options = {
      userId: 'test-user-id',
      userAgent: 'test-agent',
      ipAddress: '127.0.0.1',
    };

    const token = await service.generateRefreshToken(options);

    expect(token).toBeDefined();
    expect(prisma.refreshToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: options.userId,
          userAgent: options.userAgent,
          ipAddress: options.ipAddress,
        }),
      })
    );
  });

  it('should validate a refresh token', async () => {
    const token = 'valid-token';
    const mockTokenData = {
      token,
      userId: 'test-user-id',
      isRevoked: false,
      expiresAt: new Date(Date.now() + 10000),
      user: { id: 'test-user-id' },
    };

    mockPrisma.refreshToken.findUnique.mockResolvedValue(mockTokenData);

    const validated = await service.validateRefreshToken(token);
    expect(validated).toEqual(mockTokenData);
  });

  it('should return null for expired token', async () => {
    const token = 'expired-token';
    const mockTokenData = {
      token,
      userId: 'test-user-id',
      isRevoked: false,
      expiresAt: new Date(Date.now() - 10000),
      user: { id: 'test-user-id' },
    };

    mockPrisma.refreshToken.findUnique.mockResolvedValue(mockTokenData);

    const validated = await service.validateRefreshToken(token);
    expect(validated).toBeNull();
  });

  it('should return null for revoked token', async () => {
    const token = 'revoked-token';
    const mockTokenData = {
      token,
      userId: 'test-user-id',
      isRevoked: true,
      expiresAt: new Date(Date.now() + 10000),
      user: { id: 'test-user-id' },
    };

    mockPrisma.refreshToken.findUnique.mockResolvedValue(mockTokenData);

    const validated = await service.validateRefreshToken(token);
    expect(validated).toBeNull();
  });
});
