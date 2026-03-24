import type { EmailService } from '@/email/email.service';
import type { NotificationsService } from '@/notifications/notifications.service';
import type { PushService } from '@/push/push.service';
import { PrismaClient } from '@monorepo/database';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

// DTOs
export interface UpdateTemplateDto {
  title?: string;
  titleVi?: string;
  body?: string;
  bodyVi?: string;
  icon?: string;
  isActive?: boolean;
}

export interface CreateBroadcastDto {
  title: string;
  titleVi: string;
  body: string;
  bodyVi: string;
  icon?: string;
  url?: string;
  targetAll?: boolean;
  targetUserIds?: string[];
  scheduledAt?: Date | string;
}

export interface UpdateBroadcastDto {
  title?: string;
  titleVi?: string;
  body?: string;
  bodyVi?: string;
  icon?: string;
  url?: string;
  targetAll?: boolean;
  targetUserIds?: string[];
  scheduledAt?: Date | string | null;
}

@Injectable()
export class AdminNotificationsService {
  private readonly logger = new Logger(AdminNotificationsService.name);

  constructor(
    @Inject(PrismaClient) private readonly prisma: PrismaClient,
    private readonly pushService: PushService,
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService
  ) {}

  // ============================================
  // NOTIFICATION TEMPLATES
  // ============================================

  /**
   * List all notification templates
   */
  async listTemplates() {
    return this.prisma.notificationTemplate.findMany({
      orderBy: { type: 'asc' },
    });
  }

  /**
   * Get a single template by type
   */
  async getTemplate(type: string) {
    const template = await this.prisma.notificationTemplate.findUnique({
      where: { type },
    });

    if (!template) {
      throw new NotFoundException(`Template "${type}" not found`);
    }

    return template;
  }

  /**
   * Update a notification template (multi-language)
   */
  async updateTemplate(type: string, data: UpdateTemplateDto) {
    const template = await this.prisma.notificationTemplate.findUnique({
      where: { type },
    });

    if (!template) {
      throw new NotFoundException(`Template "${type}" not found`);
    }

    return this.prisma.notificationTemplate.update({
      where: { type },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.titleVi !== undefined && { titleVi: data.titleVi }),
        ...(data.body !== undefined && { body: data.body }),
        ...(data.bodyVi !== undefined && { bodyVi: data.bodyVi }),
        ...(data.icon !== undefined && { icon: data.icon }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    });
  }

  // ============================================
  // ADMIN BROADCAST NOTIFICATIONS
  // ============================================

  /**
   * List all broadcast notifications with pagination
   */
  async listBroadcasts(params: { skip?: number; take?: number; status?: string }) {
    const { skip = 0, take = 20, status } = params;

    const where: Record<string, unknown> = {};
    if (status) {
      where.status = status;
    }

    const [broadcasts, total] = await Promise.all([
      this.prisma.adminNotification.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.adminNotification.count({ where }),
    ]);

    return { broadcasts, total };
  }

  /**
   * Get a single broadcast by ID
   */
  async getBroadcast(id: string) {
    const broadcast = await this.prisma.adminNotification.findUnique({
      where: { id },
    });

    if (!broadcast) {
      throw new NotFoundException('Broadcast not found');
    }

    return broadcast;
  }

  /**
   * Create a new broadcast notification
   */
  async createBroadcast(data: CreateBroadcastDto) {
    return this.prisma.adminNotification.create({
      data: {
        title: data.title,
        titleVi: data.titleVi,
        body: data.body,
        bodyVi: data.bodyVi,
        icon: data.icon,
        url: data.url,
        targetAll: data.targetAll ?? true,
        targetUserIds: data.targetUserIds ?? [],
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
        status: 'pending',
      },
    });
  }

  /**
   * Update a broadcast notification
   * Cannot update if status is 'sent'
   */
  async updateBroadcast(id: string, data: UpdateBroadcastDto) {
    const broadcast = await this.prisma.adminNotification.findUnique({
      where: { id },
    });

    if (!broadcast) {
      throw new NotFoundException('Broadcast not found');
    }

    // Cannot edit sent notifications
    if (broadcast.status === 'sent') {
      throw new BadRequestException('Cannot edit a notification that has already been sent');
    }

    return this.prisma.adminNotification.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.titleVi !== undefined && { titleVi: data.titleVi }),
        ...(data.body !== undefined && { body: data.body }),
        ...(data.bodyVi !== undefined && { bodyVi: data.bodyVi }),
        ...(data.icon !== undefined && { icon: data.icon }),
        ...(data.url !== undefined && { url: data.url }),
        ...(data.targetAll !== undefined && { targetAll: data.targetAll }),
        ...(data.targetUserIds !== undefined && { targetUserIds: data.targetUserIds }),
        ...(data.scheduledAt !== undefined && {
          scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
        }),
      },
    });
  }

  /**
   * Delete a broadcast notification
   * Cannot delete if status is 'sent'
   */
  async deleteBroadcast(id: string) {
    const broadcast = await this.prisma.adminNotification.findUnique({
      where: { id },
    });

    if (!broadcast) {
      throw new NotFoundException('Broadcast not found');
    }

    if (broadcast.status === 'sent') {
      throw new BadRequestException('Cannot delete a notification that has already been sent');
    }

    await this.prisma.adminNotification.delete({ where: { id } });

    return { success: true };
  }

  /**
   * Send a broadcast notification immediately
   */
  async sendBroadcast(id: string) {
    const broadcast = await this.prisma.adminNotification.findUnique({
      where: { id },
    });

    if (!broadcast) {
      throw new NotFoundException('Broadcast not found');
    }

    if (broadcast.status === 'sent') {
      throw new BadRequestException('This notification has already been sent');
    }

    if (broadcast.status === 'cancelled') {
      throw new BadRequestException('Cannot send a cancelled notification');
    }

    // Get target users
    let users: { id: string; locale: string | null }[];

    if (broadcast.targetAll) {
      // Get all users who have enabled admin broadcasts
      users = await this.prisma.user.findMany({
        where: {
          notifyAdminBroadcast: true,
          status: 'ACTIVE',
        },
        select: { id: true, locale: true },
      });
    } else {
      // Get specific users
      users = await this.prisma.user.findMany({
        where: {
          id: { in: broadcast.targetUserIds },
          notifyAdminBroadcast: true,
          status: 'ACTIVE',
        },
        select: { id: true, locale: true },
      });
    }

    let sentCount = 0;

    // Send to each user based on their preferences
    for (const user of users) {
      // Determine language
      const title = user.locale === 'vi' ? broadcast.titleVi : broadcast.title;
      const body = user.locale === 'vi' ? broadcast.bodyVi : broadcast.body;

      // Check user preferences
      const userPrefs = await this.prisma.user.findUnique({
        where: { id: user.id },
        select: { notifyByPush: true, notifyInApp: true, notifyByEmail: true, email: true },
      });

      // Send Push notification
      if (userPrefs?.notifyByPush) {
        await this.pushService.sendToUser(user.id, {
          title,
          body,
          icon: broadcast.icon || '📢',
          url: broadcast.url || undefined,
        });
      }

      // Create In-app notification
      if (userPrefs?.notifyInApp) {
        await this.notificationsService.create({
          userId: user.id,
          title,
          message: body,
          type: 'admin_broadcast',
          actionUrl: broadcast.url || undefined,
          icon: broadcast.icon || '📢',
        });
      }

      // Send Email notification
      if (userPrefs?.notifyByEmail && userPrefs.email) {
        await this.emailService.sendNotification({
          to: userPrefs.email,
          title,
          body,
          actionUrl: broadcast.url || undefined,
          actionText: user.locale === 'vi' ? 'Xem chi tiết' : 'View Details',
        });
      }

      sentCount++;
    }

    // Update broadcast status
    await this.prisma.adminNotification.update({
      where: { id },
      data: {
        status: 'sent',
        sentAt: new Date(),
        sentCount,
      },
    });

    return { success: true, sentCount };
  }

  /**
   * Cancel a scheduled broadcast
   */
  async cancelBroadcast(id: string) {
    const broadcast = await this.prisma.adminNotification.findUnique({
      where: { id },
    });

    if (!broadcast) {
      throw new NotFoundException('Broadcast not found');
    }

    if (broadcast.status === 'sent') {
      throw new BadRequestException('Cannot cancel a notification that has already been sent');
    }

    await this.prisma.adminNotification.update({
      where: { id },
      data: { status: 'cancelled' },
    });

    return { success: true };
  }

  // ============================================
  // SCHEDULED BROADCAST PROCESSOR
  // ============================================

  /**
   * Process scheduled broadcasts - runs every minute
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async processScheduledBroadcasts() {
    const now = new Date();

    // Find broadcasts that are due
    const dueBroadcasts = await this.prisma.adminNotification.findMany({
      where: {
        status: 'pending',
        scheduledAt: { lte: now },
      },
    });

    for (const broadcast of dueBroadcasts) {
      this.logger.log(`Processing scheduled broadcast: ${broadcast.id}`);
      try {
        await this.sendBroadcast(broadcast.id);
        this.logger.log(`Sent scheduled broadcast: ${broadcast.id}`);
      } catch (error) {
        this.logger.error(`Failed to send broadcast ${broadcast.id}:`, error);
      }
    }
  }
}
