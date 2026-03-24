import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { CsrfService } from '../services/csrf.service';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(CsrfService) private csrfService: CsrfService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method;

    // Skip CSRF for safe methods
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return true;
    }

    const cookieToken = request.cookies[this.csrfService.getCookieName()];
    const headerValue = request.headers['x-csrf-token'];
    const headerToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    const bodyToken = request.body?.csrfToken;

    const token = headerToken || bodyToken;

    if (!cookieToken || !token) {
      throw new UnauthorizedException('CSRF token missing');
    }

    if (!this.csrfService.validateToken(token, cookieToken)) {
      throw new UnauthorizedException('CSRF token invalid');
    }

    return true;
  }
}
