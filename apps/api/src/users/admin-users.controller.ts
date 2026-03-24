import { RequirePermissions } from '@/auth/decorators/require-permissions.decorator';
import { AdminGuard } from '@/auth/guards/admin.guard';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/auth/guards/permissions.guard';
import { AdminPermission } from '@/auth/permissions';
import { type EnglishLevel, PrismaClient } from '@monorepo/database';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

@ApiTags('admin/users')
@Controller('admin/users')
@UseGuards(JwtAuthGuard, AdminGuard, PermissionsGuard)
export class AdminUsersController {
  constructor(@Inject(PrismaClient) private readonly prisma: PrismaClient) {}

  @Get()
  @ApiOperation({ summary: 'List all users with pagination and filters' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'level', required: false })
  @ApiQuery({ name: 'status', required: false })
  @RequirePermissions(AdminPermission.USERS_READ)
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('level') level?: string
  ) {
    const pageNum = page ? Number.parseInt(page, 10) : 1;
    const limitNum = limit ? Number.parseInt(limit, 10) : 10;
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (level && level !== 'all') {
      where.level = level.toUpperCase();
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limitNum,
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          level: true,
          createdAt: true,
          _count: {
            select: {
              wordProgress: true,
              courseEnrollments: true,
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user details with stats' })
  @RequirePermissions(AdminPermission.USERS_READ)
  async findOne(@Param('id') id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        wordProgress: {
          select: { box: true },
        },
        courseEnrollments: {
          include: {
            course: { select: { title: true, slug: true } },
          },
        },
        grammarProfile: true,
        badges: true,
        _count: {
          select: {
            wordProgress: true,
            courseEnrollments: true,
            examResults: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user (level, name, etc)' })
  @RequirePermissions(AdminPermission.USERS_WRITE)
  async update(@Param('id') id: string, @Body() data: { name?: string; level?: string }) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        name: data.name,
        ...(data.level && {
          level: data.level.toUpperCase() as EnglishLevel,
        }),
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete user' })
  @RequirePermissions(AdminPermission.USERS_DELETE)
  async delete(@Param('id') id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.user.delete({ where: { id } });

    return { success: true, message: 'User deleted' };
  }
}
