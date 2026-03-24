import { UsersService } from '@/users/users.service';
import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(ConfigService) configService: ConfigService,
    @Inject(UsersService) private usersService: UsersService,
    @Inject(PrismaClient) private prisma: PrismaClient
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'secret',
    });
  }

  async validate(payload: { sub: string; email: string; role: string; type?: string }): Promise<{
    id: string;
    email: string;
    role: string | unknown;
    type: string;
    permissions?: unknown;
    locale?: unknown;
  }> {
    if (payload.type === 'ADMIN') {
      const admin = await this.prisma.admin.findUnique({
        where: { id: payload.sub },
        include: { role: true }, // Fetch AdminRole relation
      });
      if (!admin) {
        throw new UnauthorizedException();
      }
      return {
        id: admin.id,
        email: admin.email,
        role: admin.role, // Now returns AdminRole object or null, not string
        type: 'ADMIN',
        permissions: admin.permissions,
      };
    }

    // Default to USER
    const user = await this.usersService.findOne({ id: payload.sub });
    if (!user) {
      throw new UnauthorizedException();
    }
    return {
      id: user.id,
      email: user.email,
      role: 'USER',
      type: 'USER',
      locale: user.locale,
    };
  }
}
