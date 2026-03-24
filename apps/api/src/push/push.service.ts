import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webPush from 'web-push';

export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;
  tag?: string;
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly vapidPublicKey: string;
  private readonly vapidPrivateKey: string;
  private readonly vapidSubject: string;

  constructor(
    @Inject(PrismaClient) private readonly prisma: PrismaClient,
    @Inject(ConfigService) private readonly configService: ConfigService
  ) {
    this.vapidPublicKey = this.configService.get<string>('VAPID_PUBLIC_KEY') || '';
    this.vapidPrivateKey = this.configService.get<string>('VAPID_PRIVATE_KEY') || '';
    this.vapidSubject =
      this.configService.get<string>('VAPID_SUBJECT') || 'mailto:admin@monorepo.com';

    if (this.vapidPublicKey && this.vapidPrivateKey) {
      webPush.setVapidDetails(this.vapidSubject, this.vapidPublicKey, this.vapidPrivateKey);
      this.logger.log('Web Push initialized with VAPID keys');
    } else {
      this.logger.warn('VAPID keys not configured - Web Push disabled');
    }
  }

  /**
   * Get VAPID public key for client subscription
   */
  getVapidPublicKey(): string {
    return this.vapidPublicKey;
  }

  /**
   * Subscribe a user to push notifications
   */
  async subscribe(userId: string, subscription: PushSubscriptionData, userAgent?: string) {
    // Check if subscription already exists
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint: subscription.endpoint },
    });

    if (existing) {
      // Update if it belongs to different user
      if (existing.userId !== userId) {
        return this.prisma.pushSubscription.update({
          where: { endpoint: subscription.endpoint },
          data: { userId },
        });
      }
      return existing;
    }

    // Create new subscription
    return this.prisma.pushSubscription.create({
      data: {
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        userAgent,
      },
    });
  }

  /**
   * Unsubscribe from push notifications
   */
  async unsubscribe(userId: string, endpoint: string) {
    return this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
  }

  /**
   * Unsubscribe all user subscriptions
   */
  async unsubscribeAll(userId: string) {
    return this.prisma.pushSubscription.deleteMany({
      where: { userId },
    });
  }

  /**
   * Send push notification to a specific user
   */
  async sendToUser(userId: string, payload: PushPayload) {
    if (!this.vapidPublicKey || !this.vapidPrivateKey) {
      this.logger.warn('Cannot send push: VAPID keys not configured');
      return { sent: 0, failed: 0 };
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    let sent = 0;
    let failed = 0;

    for (const sub of subscriptions) {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          JSON.stringify(payload)
        );
        sent++;
      } catch (error: unknown) {
        const err = error as { statusCode?: number };
        this.logger.error(`Failed to send push to ${sub.endpoint}:`, error);
        failed++;

        // Remove invalid subscriptions (410 Gone or 404)
        if (err.statusCode === 410 || err.statusCode === 404) {
          await this.prisma.pushSubscription.delete({
            where: { id: sub.id },
          });
          this.logger.log(`Removed expired subscription: ${sub.endpoint}`);
        }
      }
    }

    return { sent, failed };
  }

  /**
   * Send push notification to multiple users
   */
  async sendToUsers(userIds: string[], payload: PushPayload) {
    const results = await Promise.all(userIds.map((userId) => this.sendToUser(userId, payload)));

    return {
      sent: results.reduce((sum, r) => sum + r.sent, 0),
      failed: results.reduce((sum, r) => sum + r.failed, 0),
    };
  }

  /**
   * Broadcast push notification to all subscribed users
   */
  async broadcast(payload: PushPayload) {
    if (!this.vapidPublicKey || !this.vapidPrivateKey) {
      this.logger.warn('Cannot broadcast: VAPID keys not configured');
      return { sent: 0, failed: 0 };
    }

    const subscriptions = await this.prisma.pushSubscription.findMany();
    let sent = 0;
    let failed = 0;

    for (const sub of subscriptions) {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          JSON.stringify(payload)
        );
        sent++;
      } catch (error: unknown) {
        const err = error as { statusCode?: number };
        failed++;

        if (err.statusCode === 410 || err.statusCode === 404) {
          await this.prisma.pushSubscription.delete({
            where: { id: sub.id },
          });
        }
      }
    }

    return { sent, failed };
  }

  /**
   * Get subscription count for a user
   */
  async getSubscriptionCount(userId: string): Promise<number> {
    return this.prisma.pushSubscription.count({
      where: { userId },
    });
  }

  /**
   * Check if user has any subscriptions
   */
  async hasSubscription(userId: string): Promise<boolean> {
    const count = await this.getSubscriptionCount(userId);
    return count > 0;
  }
}
