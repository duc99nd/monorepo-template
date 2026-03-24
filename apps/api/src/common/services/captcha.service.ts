import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

interface CaptchaVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
  hostname?: string;
  challenge_ts?: string;
}

@Injectable()
export class CaptchaService {
  private readonly logger = new Logger(CaptchaService.name);
  private readonly enabled: boolean;
  private readonly provider: string;
  private readonly secretKey: string;
  private readonly siteKey: string;
  private readonly verifyUrl: string;

  constructor(@Inject(ConfigService) private configService: ConfigService) {
    const rawEnabled = this.configService.get<string>('CAPTCHA_ENABLED');
    this.enabled = rawEnabled === 'true';
    this.logger.log(
      `CaptchaService initialized. Raw config: ${rawEnabled}, Enabled: ${this.enabled}`
    );

    this.provider = this.configService.get<string>('CAPTCHA_PROVIDER') || 'recaptcha';
    this.secretKey = this.configService.get<string>('CAPTCHA_SECRET_KEY') || '';
    this.siteKey = this.configService.get<string>('CAPTCHA_SITE_KEY') || '';
    this.verifyUrl =
      this.configService.get<string>('CAPTCHA_VERIFY_URL') ||
      'https://www.google.com/recaptcha/api/siteverify';
  }

  isEnabled(): boolean {
    return false; // Force disabled for local debugging
    // return this.enabled;
  }

  getSiteKey(): string {
    return this.siteKey;
  }

  getProvider(): string {
    return this.provider;
  }

  async verify(token: string, ip?: string): Promise<boolean> {
    if (!this.enabled) {
      return true;
    }

    if (this.provider === 'recaptcha') {
      return this.verifyRecaptcha(token, ip);
    }

    this.logger.warn(`Unknown CAPTCHA provider: ${this.provider}`);
    return false;
  }

  private async verifyRecaptcha(token: string, ip?: string): Promise<boolean> {
    try {
      const response = await axios.post<CaptchaVerifyResponse>(
        this.verifyUrl,
        {},
        {
          params: {
            secret: this.secretKey,
            response: token,
            remoteip: ip,
          },
        }
      );

      return response.data.success;
    } catch (error) {
      this.logger.error('Failed to verify reCAPTCHA', error);
      return false;
    }
  }
}
