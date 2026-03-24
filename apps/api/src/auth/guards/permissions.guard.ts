import type { AuthenticatedRequest } from '@/common/types';
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import type { AdminPermission } from '../permissions';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(@Inject(Reflector) private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<AdminPermission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true; // No specific permissions required
    }

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // 1. Must be ADMIN
    if (!user || user.type !== 'ADMIN') {
      throw new ForbiddenException('Admin access required');
    }

    const userPermissions = new Set<string>();

    // 2. Add permissions from Dynamic Role
    if (user.role && typeof user.role !== 'string') {
      // Super Admin bypass
      if (user.role.name === 'Super Admin') return true;

      const rolePermissions = user.role.permissions;
      if (Array.isArray(rolePermissions)) {
        for (const p of rolePermissions) {
          userPermissions.add(String(p));
        }
      }
    }

    // 3. Add custom permissions from User entity (Override/Addon)
    if (Array.isArray(user.permissions)) {
      for (const p of user.permissions) {
        userPermissions.add(String(p));
      }
    }

    // 4. Check for implicit ALL access (e.g. if we had a super admin logic, but now based on permissions)
    // NOTE: If creating a Super Admin role in DB, ensure it has ALL permission strings or a special '*' string
    // Here we check explicit matches

    // 5. Check if User has ALL required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      userPermissions.has(permission)
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
