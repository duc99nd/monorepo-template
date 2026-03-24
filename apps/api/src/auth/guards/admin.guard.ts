import type { AuthenticatedRequest } from '@/common/types';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || user.type !== 'ADMIN') {
      throw new UnauthorizedException('Admin access required');
    }

    return true;
  }
}
