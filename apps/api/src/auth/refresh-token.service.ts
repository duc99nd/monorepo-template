import * as crypto from 'node:crypto';
import { PrismaClient, type RefreshToken } from '@monorepo/database';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

interface CreateRefreshTokenOptions {
  userId: string;
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class RefreshTokenService {
  constructor(
    @Inject(PrismaClient) private prisma: PrismaClient,
    @Inject(JwtService) private jwtService: JwtService,
    @Inject(ConfigService) private configService: ConfigService
  ) {}

  async generateRefreshToken(options: CreateRefreshTokenOptions): Promise<string> {
    const expiresIn = this.configService.get<string>('JWT_REFRESH_TOKEN_EXPIRES_IN') || '7d';
    const expiresAt = new Date(Date.now() + this.parseExpiration(expiresIn));

    const token = crypto.randomBytes(64).toString('hex');

    await this.prisma.refreshToken.create({
      data: {
        userId: options.userId,
        token,
        userAgent: options.userAgent,
        ipAddress: options.ipAddress,
        expiresAt,
      },
    });

    return token;
  }

  async validateRefreshToken(token: string): Promise<RefreshToken | null> {
    const refreshToken = await this.prisma.refreshToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!refreshToken) {
      return null;
    }

    if (refreshToken.isRevoked || refreshToken.expiresAt < new Date()) {
      return null;
    }

    return refreshToken;
  }

  async rotateRefreshToken(
    oldToken: string,
    userAgent?: string,
    ipAddress?: string
  ): Promise<string> {
    const refreshToken = await this.validateRefreshToken(oldToken);

    if (!refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Revoke old token
    await this.revokeRefreshToken(oldToken);

    // Generate new token
    return this.generateRefreshToken({
      userId: refreshToken.userId,
      userAgent,
      ipAddress,
    });
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await this.prisma.refreshToken.update({
      where: { token },
      data: { isRevoked: true },
    });
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId },
      data: { isRevoked: true },
    });
  }

  async cleanupExpiredTokens(): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: new Date() } }, { isRevoked: true }],
      },
    });
  }

  private parseExpiration(expiration: string): number {
    const match = /^\d+[smhd]$/.exec(expiration);
    if (!match) {
      throw new UnauthorizedException('Invalid refresh token expiration format');
    }

    const unit = expiration.slice(-1);
    const value = Number.parseInt(expiration.slice(0, -1), 10);

    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60000,
      h: 3600000,
      d: 86400000,
    };

    return value * multipliers[unit];
  }
}
