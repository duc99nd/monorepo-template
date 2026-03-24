import { Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser | null,
    _info: unknown,
    _context: ExecutionContext,
    _status?: unknown
  ): TUser | null {
    // If error or no user, return null user instead of throwing
    if (err || !user) {
      return null;
    }
    return user;
  }
}
