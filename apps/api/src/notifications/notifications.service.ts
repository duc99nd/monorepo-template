import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable } from '@nestjs/common';
import { EventsGateway } from '../events/events.gateway';

export interface CreateNotificationDto {
  userId: string;
  title: string;
  message: string;
  type:
    | 'streak_reminder'
    | 'review_due'
    | 'achievement'
    | 'course_complete'
    | 'level_up'
    | 'new_content'
    | 'new_user'
    | 'milestone'
    | 'system_alert'
    | 'admin_broadcast'
    | 'info'
    | 'success'
    | 'warning'
    | 'error';
  link?: string;
  actionUrl?: string;
  icon?: string;
}

export interface NotificationFilters {
  unreadOnly?: boolean;
  type?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(PrismaClient) private readonly prisma: PrismaClient,
    @Inject(EventsGateway) private readonly eventsGateway: EventsGateway
  ) {}

  /**
   * Create a notification and emit it via WebSocket
   */
  async create(data: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: data.userId,
        title: data.title,
        message: data.message,
        type: data.type,
        link: data.link,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    // Emit to user via WebSocket
    this.eventsGateway.emitToUser(data.userId, 'notification', notification);

    return notification;
  }

  /**
   * Create notification for admin (broadcast to all admins)
   */
  async createAdminNotification(data: Omit<CreateNotificationDto, 'userId'>) {
    // For admin notifications, we'll broadcast to admin room
    this.eventsGateway.emitToAdmins('admin:notification', {
      title: data.title,
      message: data.message,
      type: data.type,
      link: data.link,
      createdAt: new Date(),
    });
  }

  /**
   * Get notifications for a user
   */
  async findAll(userId: string, filters: NotificationFilters = {}) {
    const { unreadOnly, type, limit = 20, offset = 0 } = filters;

    const where: Record<string, unknown> = { userId };

    if (unreadOnly) {
      where.read = false;
    }

    if (type) {
      where.type = type;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, read: false },
      }),
    ]);

    return {
      notifications,
      total,
      unreadCount,
      hasMore: offset + notifications.length < total,
    };
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, read: false },
    });
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { read: true },
    });
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }

  /**
   * Delete a notification
   */
  async delete(notificationId: string, userId: string) {
    return this.prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
  }

  /**
   * Delete all read notifications older than 30 days
   */
  async cleanupOldNotifications() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    return this.prisma.notification.deleteMany({
      where: {
        read: true,
        createdAt: { lt: thirtyDaysAgo },
      },
    });
  }

  // ============================================
  // Helper methods for common notification types
  // ============================================

  async notifyStreakReminder(userId: string, streakCount: number) {
    return this.create({
      userId,
      title: 'Keep your streak going! 🔥',
      message: `Don't break your ${streakCount}-day streak! Practice now to maintain it.`,
      type: 'streak_reminder',
      link: '/vocabulary/review',
    });
  }

  async notifyReviewDue(userId: string, wordCount: number) {
    return this.create({
      userId,
      title: 'Words ready for review 📚',
      message: `You have ${wordCount} words due for review. Keep learning!`,
      type: 'review_due',
      link: '/vocabulary/review',
    });
  }

  async notifyAchievement(userId: string, badgeName: string, badgeDescription: string) {
    return this.create({
      userId,
      title: 'Achievement Unlocked! 🎉',
      message: `You earned the "${badgeName}" badge: ${badgeDescription}`,
      type: 'achievement',
      link: '/profile#badges',
    });
  }

  async notifyCourseComplete(userId: string, courseTitle: string, courseSlug: string) {
    return this.create({
      userId,
      title: 'Course Completed! 🎓',
      message: `Congratulations! You completed "${courseTitle}"`,
      type: 'course_complete',
      link: `/courses/${courseSlug}`,
    });
  }

  async notifyLevelUp(userId: string, newLevel: string) {
    return this.create({
      userId,
      title: 'Level Up! ⬆️',
      message: `Congratulations! You've advanced to ${newLevel} level!`,
      type: 'level_up',
      link: '/profile',
    });
  }

  async notifyNewUser(userName: string, userEmail: string, userId: string) {
    await this.createAdminNotification({
      title: 'New User Registered 👤',
      message: `${userName || userEmail} just joined the platform!`,
      type: 'new_user',
      link: `/admin/users?id=${userId}`,
    });
  }
}
