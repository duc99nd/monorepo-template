import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '@/common/types';
import { Body, Controller, Delete, Get, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PushService, type PushSubscriptionData } from './push.service';

@ApiTags('push')
@Controller('push')
export class PushController {
  constructor(@Inject(PushService) private readonly pushService: PushService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Get VAPID public key for push subscription' })
  getVapidPublicKey() {
    return {
      publicKey: this.pushService.getVapidPublicKey(),
    };
  }

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Subscribe to push notifications' })
  async subscribe(
    @Req() req: AuthenticatedRequest,
    @Body() body: { subscription: PushSubscriptionData; userAgent?: string }
  ) {
    const result = await this.pushService.subscribe(req.user.id, body.subscription, body.userAgent);
    return { success: true, subscription: result };
  }

  @Delete('unsubscribe')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Unsubscribe from push notifications' })
  async unsubscribe(@Req() req: AuthenticatedRequest, @Body() body: { endpoint: string }) {
    await this.pushService.unsubscribe(req.user.id, body.endpoint);
    return { success: true };
  }

  @Delete('unsubscribe-all')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Unsubscribe all push subscriptions' })
  async unsubscribeAll(@Req() req: AuthenticatedRequest) {
    await this.pushService.unsubscribeAll(req.user.id);
    return { success: true };
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get push subscription status' })
  async getStatus(@Req() req: AuthenticatedRequest) {
    const count = await this.pushService.getSubscriptionCount(req.user.id);
    return {
      subscribed: count > 0,
      subscriptionCount: count,
    };
  }
}
