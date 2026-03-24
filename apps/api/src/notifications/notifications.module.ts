import { DatabaseModule } from '@/database/database.module';
import { EmailModule } from '@/email/email.module';
import { EventsModule } from '@/events/events.module';
import { PushModule } from '@/push/push.module';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { MailProcessor } from './mail.processor';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { StreakReminderService } from './streak-reminder.service';

@Module({
  imports: [
    DatabaseModule,
    EventsModule,
    PushModule,
    EmailModule,
    ScheduleModule.forRoot(),
    BullModule.registerQueue({
      name: 'mail',
    }),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, MailProcessor, StreakReminderService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
