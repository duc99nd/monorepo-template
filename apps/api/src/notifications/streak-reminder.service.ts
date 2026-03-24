import type { EmailService } from '@/email/email.service';
import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { PushService } from '../push/push.service';
import { NotificationsService } from './notifications.service';

@Injectable()
export class StreakReminderService {
  private readonly logger = new Logger(StreakReminderService.name);

  constructor(
    @Inject(PrismaClient) private readonly prisma: PrismaClient,
    private readonly pushService: PushService,
    @Inject(NotificationsService) private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService
  ) {}

  /**
   * Send streak reminder at 8 PM local time
   * Users who haven't done any activity today will receive a reminder
   */
  @Cron(CronExpression.EVERY_DAY_AT_8PM)
  async sendStreakReminders() {
    this.logger.log('Running streak reminder job...');

    const template = await this.prisma.notificationTemplate.findUnique({
      where: { type: 'streak_reminder' },
    });

    if (!template?.isActive) {
      this.logger.log('Streak reminder template is disabled, skipping.');
      return { sent: 0, failed: 0 };
    }

    const usersAtRisk = await this.findUsersAtRisk();
    this.logger.log(`Found ${usersAtRisk.length} users at risk of losing streak`);

    const results = { pushSent: 0, pushFailed: 0, inAppSent: 0, emailSent: 0 };

    for (const user of usersAtRisk) {
      const userResults = await this.sendUserReminder(user, template);
      results.pushSent += userResults.pushSent;
      results.pushFailed += userResults.pushFailed;
      results.inAppSent += userResults.inAppSent;
      results.emailSent += userResults.emailSent;
    }

    this.logger.log(
      `Streak reminders - Push sent: ${results.pushSent}, failed: ${results.pushFailed}, In-app: ${results.inAppSent}, Email: ${results.emailSent}`
    );
    return results;
  }

  private async findUsersAtRisk() {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return this.prisma.user.findMany({
      where: {
        notifyStreakReminder: true,
        currentStreak: { gt: 0 },
        activities: { none: { createdAt: { gte: todayStart } } },
        OR: [
          { notifyByPush: true, pushSubscriptions: { some: {} } },
          { notifyInApp: true },
          { notifyByEmail: true },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        currentStreak: true,
        notifyByPush: true,
        notifyInApp: true,
        notifyByEmail: true,
        locale: true,
      },
    });
  }

  private async sendUserReminder(
    user: {
      id: string;
      email: string | null;
      currentStreak: number;
      notifyByPush: boolean;
      notifyInApp: boolean;
      notifyByEmail: boolean;
      locale: string | null;
    },
    template: {
      title: string;
      titleVi: string | null;
      body: string;
      bodyVi: string | null;
      icon: string | null;
    }
  ) {
    const results = { pushSent: 0, pushFailed: 0, inAppSent: 0, emailSent: 0 };
    const isVietnamese = user.locale === 'VI';
    const title = (isVietnamese && template.titleVi ? template.titleVi : template.title).replace(
      '{{streak}}',
      String(user.currentStreak)
    );
    const body = (isVietnamese && template.bodyVi ? template.bodyVi : template.body).replace(
      '{{streak}}',
      String(user.currentStreak)
    );

    if (user.notifyByPush) {
      try {
        const result = await this.pushService.sendToUser(user.id, {
          title,
          body,
          icon: template.icon || '/favicon.png',
          url: '/games',
          tag: 'streak-reminder',
        });
        results.pushSent += result.sent;
        results.pushFailed += result.failed;
      } catch {
        results.pushFailed++;
      }
    }

    if (user.notifyInApp) {
      try {
        await this.notificationsService.create({
          userId: user.id,
          title,
          message: body,
          type: 'streak_reminder',
          link: '/games',
        });
        results.inAppSent++;
      } catch {
        // Logged elsewhere
      }
    }

    if (user.notifyByEmail && user.email) {
      try {
        await this.emailService.sendNotification({
          to: user.email,
          title,
          body,
          actionUrl: '/games',
          actionText: user.locale === 'VI' ? 'Học ngay' : 'Learn Now',
        });
        results.emailSent++;
      } catch {
        // Logged elsewhere
      }
    }

    return results;
  }

  /**
   * Send quest reminder in the morning
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendQuestReminders() {
    this.logger.log('Running quest reminder job...');

    // Fetch template from DB
    const template = await this.prisma.notificationTemplate.findUnique({
      where: { type: 'quest_reminder' },
    });

    if (!template?.isActive) {
      this.logger.log('Quest reminder template is disabled, skipping.');
      return { sent: 0, failed: 0 };
    }

    // Find users who opt-in to quest reminders and have push enabled
    const usersWithPush = await this.prisma.user.findMany({
      where: {
        notifyQuestReminder: true, // User preference check
        notifyByPush: true,
        pushSubscriptions: { some: {} },
      },
      select: { id: true, locale: true },
    });

    let sent = 0;
    let failed = 0;

    for (const user of usersWithPush) {
      const isVietnamese = user.locale === 'VI';
      const title = isVietnamese ? template.titleVi : template.title;
      const body = isVietnamese ? template.bodyVi : template.body;

      try {
        const result = await this.pushService.sendToUser(user.id, {
          title,
          body,
          icon: template.icon || '/favicon.png',
          url: '/quests',
          tag: 'daily-quests',
        });
        sent += result.sent;
        failed += result.failed;
      } catch (error) {
        this.logger.error(`Failed to send quest reminder to user ${user.id}:`, error);
        failed++;
      }
    }

    this.logger.log(`Quest reminders sent: ${sent}, failed: ${failed}`);
    return { sent, failed };
  }
}
