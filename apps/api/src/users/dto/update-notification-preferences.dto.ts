import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateNotificationPreferencesDto {
  // Notification types
  @ApiPropertyOptional({ description: 'Receive streak reminder notifications' })
  @IsBoolean()
  @IsOptional()
  notifyStreakReminder?: boolean;

  @ApiPropertyOptional({ description: 'Receive quest reminder notifications' })
  @IsBoolean()
  @IsOptional()
  notifyQuestReminder?: boolean;

  @ApiPropertyOptional({ description: 'Receive admin broadcast notifications' })
  @IsBoolean()
  @IsOptional()
  notifyAdminBroadcast?: boolean;

  // Notification channels
  @ApiPropertyOptional({ description: 'Receive push notifications' })
  @IsBoolean()
  @IsOptional()
  notifyByPush?: boolean;

  @ApiPropertyOptional({ description: 'Receive email notifications' })
  @IsBoolean()
  @IsOptional()
  notifyByEmail?: boolean;

  @ApiPropertyOptional({ description: 'Receive in-app notifications' })
  @IsBoolean()
  @IsOptional()
  notifyInApp?: boolean;
}
