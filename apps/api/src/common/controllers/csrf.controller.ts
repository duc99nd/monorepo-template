import type { CaptchaResponseDto } from '@/auth/dto/captcha.dto';
import { Public } from '@/common/decorators/public.decorator';
import { CaptchaService } from '@/common/services/captcha.service';
import { CsrfService } from '@/common/services/csrf.service';
import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

@ApiTags('common')
@Controller('common')
export class CsrfController {
  constructor(
    @Inject(CaptchaService) private captchaService: CaptchaService,
    @Inject(CsrfService) private csrfService: CsrfService
  ) {}

  @Public()
  @Get('captcha-info')
  @ApiOperation({ summary: 'Get captcha information' })
  @ApiResponse({ status: 200, description: 'Captcha info.' })
  getCaptchaInfo(): CaptchaResponseDto {
    return {
      success: true,
      siteKey: this.captchaService.getSiteKey(),
      provider: this.captchaService.getProvider(),
    };
  }

  @Public()
  @Get('csrf-token')
  @ApiOperation({ summary: 'Get CSRF token' })
  @ApiResponse({ status: 200, description: 'CSRF token for double-submit cookie pattern.' })
  getCsrfToken(@Res({ passthrough: true }) res: Response): { csrfToken: string } {
    const { token, secret } = this.csrfService.generateToken();

    res.cookie(this.csrfService.getCookieName(), secret, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: this.csrfService.getExpiresIn() * 1000,
      path: '/',
    });

    return { csrfToken: token };
  }
}
