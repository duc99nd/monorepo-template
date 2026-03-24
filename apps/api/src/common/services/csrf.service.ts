import * as crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CsrfService {
  private readonly secret: string;
  private readonly cookieName: string;
  private readonly expiresIn: number;

  constructor(@Inject(ConfigService) private configService: ConfigService) {
    this.secret = this.configService.get<string>('CSRF_SECRET') || 'default-csrf-secret';
    this.cookieName = this.configService.get<string>('CSRF_COOKIE_NAME') || '_csrf';
    this.expiresIn = this.configService.get<number>('CSRF_EXPIRES_IN') || 86400;
  }

  generateToken(): { token: string; secret: string } {
    const secret = crypto.randomBytes(32).toString('hex');
    const token = this.createToken(secret);
    return { token, secret };
  }

  validateToken(token: string, secret: string): boolean {
    const expectedToken = this.createToken(secret);
    return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expectedToken));
  }

  public createToken(secret: string): string {
    const hmac = crypto.createHmac('sha256', this.secret);
    hmac.update(secret);
    return hmac.digest('hex');
  }

  getCookieName(): string {
    return this.cookieName;
  }

  getExpiresIn(): number {
    return this.expiresIn;
  }
}
