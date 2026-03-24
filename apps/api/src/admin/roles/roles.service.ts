import { AdminPermission } from '@/auth/permissions';
import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable } from '@nestjs/common';

@Injectable()
export class RolesService {
  constructor(@Inject(PrismaClient) private readonly prisma: PrismaClient) {}

  async listRoles() {
    return this.prisma.adminRole.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { admins: true },
        },
      },
    });
  }

  async getRoleById(id: string) {
    return this.prisma.adminRole.findUnique({
      where: { id },
      include: {
        _count: {
          select: { admins: true },
        },
      },
    });
  }

  async createRole(data: { name: string; description?: string; permissions: string[] }) {
    // Validate permissions
    const validPermissions = Object.values(AdminPermission);
    const hasInvalid = data.permissions.some(
      (p) => !validPermissions.includes(p as AdminPermission)
    );

    if (hasInvalid) {
      throw new Error('Invalid permissions provided');
    }

    return this.prisma.adminRole.create({
      data: {
        name: data.name,
        description: data.description,
        permissions: data.permissions,
      },
    });
  }

  async updateRole(
    id: string,
    data: { name?: string; description?: string; permissions?: string[] }
  ) {
    if (data.permissions) {
      const validPermissions = Object.values(AdminPermission);
      const hasInvalid = data.permissions.some(
        (p) => !validPermissions.includes(p as AdminPermission)
      );
      if (hasInvalid) {
        throw new Error('Invalid permissions provided');
      }
    }

    return this.prisma.adminRole.update({
      where: { id },
      data,
    });
  }

  async deleteRole(id: string) {
    const role = await this.prisma.adminRole.findUnique({
      where: { id },
      include: {
        _count: {
          select: { admins: true },
        },
      },
    });

    if (!role) {
      throw new Error('Role not found');
    }

    if (role._count.admins > 0) {
      throw new Error(`Cannot delete role with ${role._count.admins} assigned admins.`);
    }

    return this.prisma.adminRole.delete({
      where: { id },
    });
  }

  getAvailablePermissions() {
    return Object.values(AdminPermission);
  }
}
