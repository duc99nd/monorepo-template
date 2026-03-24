import { NoHTML, NoSQLInjection, Trim } from '@/common/validators/custom-validators';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  @Trim()
  email!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MinLength(6)
  @Trim()
  @NoHTML()
  @NoSQLInjection()
  password!: string;

  @ApiProperty({ required: false })
  @IsString()
  captchaToken?: string;
}
