import * as crypto from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  private readonly secret: string;
  private readonly cookieName: string;
  private readonly expiresIn: number;

  constructor() {
    this.secret = process.env.CSRF_SECRET || 'default-csrf-secret';
    this.cookieName = process.env.CSRF_COOKIE_NAME || '_csrf';
    this.expiresIn = Number.parseInt(process.env.CSRF_EXPIRES_IN || '86400', 10);
  }

  use(req: Request, res: Response, next: NextFunction) {
    const csrfSecret = req.cookies[this.cookieName];

    if (!csrfSecret) {
      const secret = crypto.randomBytes(32).toString('hex');
      const token = this.createToken(secret);

      res.cookie(this.cookieName, secret, {
        httpOnly: false, // Client needs to read this for double-submit pattern
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: this.expiresIn * 1000,
        path: '/',
      });

      req.csrfToken = () => token;
    } else {
      const token = this.createToken(csrfSecret);
      req.csrfToken = () => token;
    }

    next();
  }

  private createToken(secret: string): string {
    const hmac = crypto.createHmac('sha256', this.secret);
    hmac.update(secret);
    return hmac.digest('hex');
  }
}
