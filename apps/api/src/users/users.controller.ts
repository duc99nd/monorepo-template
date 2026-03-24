import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { ActivityService } from '@/common/activity.service';
import type { AuthenticatedRequest } from '@/common/types';
import type { Prisma } from '@monorepo/database';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    @Inject(UsersService) private readonly usersService: UsersService,
    @Inject(ActivityService) private readonly activityService: ActivityService
  ) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@Req() req: AuthenticatedRequest) {
    return this.usersService.findOne({ id: req.user.id });
  }

  @Put('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update current user profile' })
  async updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body(ValidationPipe) body: UpdateProfileDto
  ) {
    return this.usersService.update({
      where: { id: req.user.id },
      data: body,
    });
  }

  @Get('streak')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user streak information' })
  async getStreak(@Req() req: AuthenticatedRequest) {
    return this.activityService.getStreakInfo(req.user.id);
  }

  @Post('streak/freeze')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Use a streak freeze to preserve current streak' })
  async useStreakFreeze(@Req() req: AuthenticatedRequest) {
    return this.activityService.useStreakFreeze(req.user.id);
  }

  @Get('activity/calendar')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get activity calendar for heatmap visualization' })
  async getActivityCalendar(@Req() req: AuthenticatedRequest, @Query('days') days?: string) {
    const daysNumber = days ? Number.parseInt(days, 10) : 90;
    return this.activityService.getActivityCalendar(req.user.id, daysNumber);
  }

  @Get('me/onboarding')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get onboarding completion status' })
  async getOnboardingStatus(@Req() req: AuthenticatedRequest) {
    const user = await this.usersService.findOne({ id: req.user.id });
    return { hasCompleted: user?.hasCompletedOnboarding ?? false };
  }

  @Put('me/onboarding/complete')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Mark onboarding as completed' })
  async completeOnboarding(@Req() req: AuthenticatedRequest) {
    await this.usersService.update({
      where: { id: req.user.id },
      data: { hasCompletedOnboarding: true },
    });
    return { success: true, hasCompleted: true };
  }

  @Put('me/onboarding/reset')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Reset onboarding for replay' })
  async resetOnboarding(@Req() req: AuthenticatedRequest) {
    await this.usersService.update({
      where: { id: req.user.id },
      data: { hasCompletedOnboarding: false },
    });
    return { success: true, hasCompleted: false };
  }

  @Get('me/notification-preferences')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get user notification preferences' })
  async getNotificationPreferences(@Req() req: AuthenticatedRequest) {
    const user = await this.usersService.findOne({ id: req.user.id });
    return {
      // Notification types
      notifyStreakReminder: user?.notifyStreakReminder ?? true,
      notifyQuestReminder: user?.notifyQuestReminder ?? true,
      notifyAdminBroadcast: user?.notifyAdminBroadcast ?? true,
      // Notification channels
      notifyByPush: user?.notifyByPush ?? true,
      notifyByEmail: user?.notifyByEmail ?? false,
      notifyInApp: user?.notifyInApp ?? true,
    };
  }

  @Put('me/notification-preferences')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update user notification preferences' })
  async updateNotificationPreferences(
    @Req() req: AuthenticatedRequest,
    @Body(ValidationPipe) body: UpdateNotificationPreferencesDto
  ) {
    await this.usersService.update({
      where: { id: req.user.id },
      data: {
        ...(body.notifyStreakReminder !== undefined && {
          notifyStreakReminder: body.notifyStreakReminder,
        }),
        ...(body.notifyQuestReminder !== undefined && {
          notifyQuestReminder: body.notifyQuestReminder,
        }),
        ...(body.notifyAdminBroadcast !== undefined && {
          notifyAdminBroadcast: body.notifyAdminBroadcast,
        }),
        ...(body.notifyByPush !== undefined && { notifyByPush: body.notifyByPush }),
        ...(body.notifyByEmail !== undefined && { notifyByEmail: body.notifyByEmail }),
        ...(body.notifyInApp !== undefined && { notifyInApp: body.notifyInApp }),
      },
    });
    return { success: true };
  }

  // Admin Endpoints matching Next.js route handlers
  @Get()
  @UseGuards(JwtAuthGuard) // Add AdminGuard later
  @ApiOperation({ summary: 'List all users (Admin)' })
  // biome-ignore lint/suspicious/noExplicitAny: Proxy endpoint accepts flexible query
  async findAll(@Query() query: any) {
    // Simplified proxy logic, ideally use a proper DTO
    return this.usersService.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: 'Create user (Admin)' })
  async create(@Body() data: Prisma.UserCreateInput) {
    return this.usersService.create(data);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get user by ID (Admin)' })
  async findOne(@Param('id') id: string) {
    return this.usersService.findOne({ id });
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update user (Admin)' })
  async update(@Param('id') id: string, @Body() data: Prisma.UserUpdateInput) {
    return this.usersService.update({ where: { id }, data });
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete user (Admin)' })
  async delete(@Param('id') id: string) {
    return this.usersService.delete({ id });
  }
}
