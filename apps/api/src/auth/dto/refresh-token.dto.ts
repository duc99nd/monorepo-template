import { NoSQLInjection } from '@/common/validators/custom-validators';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @NoSQLInjection()
  refresh_token!: string;
}
