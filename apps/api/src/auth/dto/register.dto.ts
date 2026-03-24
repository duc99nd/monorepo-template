import {
  MinPasswordLength,
  NoHTML,
  NoSQLInjection,
  Trim,
} from '@/common/validators/custom-validators';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty()
  @IsEmail()
  @Trim()
  email!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MinPasswordLength()
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must contain uppercase, lowercase, and number',
  })
  @Trim()
  @NoHTML()
  @NoSQLInjection()
  password!: string;

  @ApiProperty({ required: false })
  @IsString()
  @MaxLength(100)
  @Trim()
  @NoHTML()
  @NoSQLInjection()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  captchaToken?: string;
}
