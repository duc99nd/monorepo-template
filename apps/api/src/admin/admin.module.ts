import { DatabaseModule } from '@/database/database.module';
import { EmailModule } from '@/email/email.module';
import { NotificationsModule } from '@/notifications/notifications.module';
import { PushModule } from '@/push/push.module';
import { Module } from '@nestjs/common';
import { AdminNotificationsService } from './admin-notifications.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { RolesModule } from './roles/roles.module';

@Module({
  imports: [DatabaseModule, RolesModule, PushModule, NotificationsModule, EmailModule],
  providers: [AdminService, AdminNotificationsService],
  controllers: [AdminController],
  exports: [AdminService, AdminNotificationsService],
})
export class AdminModule {}
