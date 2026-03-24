import { ActivityService } from '@/common/activity.service';
import { DatabaseModule } from '@/database/database.module';
import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [DatabaseModule],
  controllers: [UsersController],
  providers: [UsersService, ActivityService],
  exports: [UsersService],
})
export class UsersModule {}
