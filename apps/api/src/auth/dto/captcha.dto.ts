import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyCaptchaDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  token!: string;
}

export class CaptchaResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty()
  siteKey!: string;

  @ApiProperty()
  provider!: string;
}
