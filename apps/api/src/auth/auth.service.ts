import { NotificationsService } from '@/notifications/notifications.service';
import { UsersService } from '@/users/users.service';
import { type AdminRole, PrismaClient, UserStatus } from '@monorepo/database';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { RefreshTokenService } from './refresh-token.service';

export interface ValidatedUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  locale: string;
  level: string | null;
  role?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ValidatedAdmin {
  id: string;
  email: string;
  name: string;
  image: string | null;
  role: AdminRole | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(UsersService) private usersService: UsersService,
    @Inject(JwtService) private jwtService: JwtService,
    @Inject(NotificationsService) private notificationsService: NotificationsService,
    @Inject(RefreshTokenService) private refreshTokenService: RefreshTokenService,
    @Inject(PrismaClient) private prisma: PrismaClient
  ) {}

  async validateUser(email: string, pass: string): Promise<ValidatedUser | null> {
    const user = await this.usersService.findOne({ email });
    if (user?.password && (await bcrypt.compare(pass, user.password))) {
      // Check user status
      if (user.status === UserStatus.DEACTIVATED) {
        throw new ForbiddenException('Account has been deactivated. Please contact support.');
      }
      if (user.status === UserStatus.BANNED) {
        throw new ForbiddenException('Account has been banned.');
      }

      const { password, ...result } = user;
      return { ...result, role: 'USER' };
    }
    return null;
  }

  async validateAdmin(email: string, pass: string): Promise<ValidatedAdmin | null> {
    const admin = await this.prisma.admin.findUnique({
      where: { email },
      include: { role: true },
    });
    if (admin && (await bcrypt.compare(pass, admin.password))) {
      const { password, permissions, ...result } = admin;
      return result;
    }
    return null;
  }

  async login(loginDto: LoginDto, userAgent?: string, ipAddress?: string) {
    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: 'USER',
      type: 'USER',
    };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = await this.refreshTokenService.generateRefreshToken({
      userId: user.id,
      userAgent,
      ipAddress,
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: 900, // 15 minutes
      user,
    };
  }

  async adminLogin(loginDto: LoginDto, userAgent?: string, ipAddress?: string) {
    const admin = await this.validateAdmin(loginDto.email, loginDto.password);
    if (!admin) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const payload = {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      type: 'ADMIN',
    };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = await this.refreshTokenService.generateRefreshToken({
      userId: admin.id,
      userAgent,
      ipAddress,
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: 900,
      user: admin,
    };
  }

  async register(registerDto: RegisterDto, userAgent?: string, ipAddress?: string) {
    const existingUser = await this.usersService.findOne({
      email: registerDto.email,
    });

    // Handle existing user cases
    if (existingUser) {
      // If account is banned, don't allow registration
      if (existingUser.status === UserStatus.BANNED) {
        throw new ForbiddenException('This email has been banned.');
      }

      // If account is active, email is taken
      if (existingUser.status === UserStatus.ACTIVE) {
        throw new ConflictException('Email already exists');
      }

      // If account is deactivated, anonymize the old email to free it up for new registration
      await this.usersService.update({
        where: { id: existingUser.id },
        data: {
          email: `deleted_${Date.now()}_${existingUser.email}`,
        },
      });
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 12);

    const user = await this.usersService.create({
      email: registerDto.email,
      password: hashedPassword,
      name: registerDto.name,
      locale: 'VI',
    });

    const { password, ...result } = user;

    const payload = {
      sub: user.id,
      email: user.email,
      role: 'USER',
      type: 'USER',
    };
    const accessToken = this.jwtService.sign(payload);
    const refreshToken = await this.refreshTokenService.generateRefreshToken({
      userId: user.id,
      userAgent,
      ipAddress,
    });

    this.notificationsService.notifyNewUser(result.name || '', result.email, result.id);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: 900,
      user: { ...result, role: 'USER' },
    };
  }

  async refreshToken(refreshToken: string, userAgent?: string, ipAddress?: string) {
    const validToken = await this.refreshTokenService.validateRefreshToken(refreshToken);

    if (!validToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const payload = {
      sub: validToken.userId,
      email: 'user' in validToken ? (validToken.user as { email: string }).email : undefined,
      role: 'USER',
      type: 'USER',
    };

    const accessToken = this.jwtService.sign(payload);
    const newRefreshToken = await this.refreshTokenService.rotateRefreshToken(
      refreshToken,
      userAgent,
      ipAddress
    );

    return {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: 'Bearer',
      expires_in: 900,
    };
  }

  async logout(refreshToken: string) {
    await this.refreshTokenService.revokeRefreshToken(refreshToken);
  }

  async logoutAll(userId: string) {
    await this.refreshTokenService.revokeAllUserTokens(userId);
  }

  async validateSocialUser(profile: {
    email: string;
    name: string;
    picture?: string;
    provider: string;
    providerId: string;
  }) {
    let user = await this.usersService.findOne({ email: profile.email });

    if (user) {
      // Check user status
      if (user.status === UserStatus.BANNED) {
        throw new ForbiddenException('Account has been banned.');
      }

      // If account is deactivated, anonymize old email and create new account
      if (user.status === UserStatus.DEACTIVATED) {
        await this.usersService.update({
          where: { id: user.id },
          data: {
            email: `deleted_${Date.now()}_${user.email}`,
          },
        });
        user = null; // Force create new account below
      } else {
        // Sync user info from OAuth provider (update name and image if missing)
        const updates: { name?: string; image?: string } = {};

        if (!user.name && profile.name) {
          updates.name = profile.name;
        }

        if (!user.image && profile.picture) {
          updates.image = profile.picture;
        }

        if (Object.keys(updates).length > 0) {
          user = await this.usersService.update({
            where: { id: user.id },
            data: updates,
          });
        }
      }
    }

    if (!user) {
      // Create new user
      user = await this.usersService.create({
        email: profile.email,
        name: profile.name,
        image: profile.picture,
        locale: 'VI',
      });
    }

    const { password: _, ...result } = user;
    return { ...result, role: 'USER' };
  }
}
