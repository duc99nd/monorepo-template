import { RequirePermissions } from '@/auth/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/auth/guards/permissions.guard';
import { AdminPermission } from '@/auth/permissions';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';

@ApiTags('admin-roles')
@Controller('admin/roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(@Inject(RolesService) private readonly rolesService: RolesService) {}

  @Get('permissions')
  @ApiOperation({ summary: 'List all available permission codes' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  getPermissions() {
    return this.rolesService.getAvailablePermissions();
  }

  @Get()
  @ApiOperation({ summary: 'List all roles' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async listRoles() {
    return this.rolesService.listRoles();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get role details' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async getRoleById(@Param('id') id: string) {
    const role = await this.rolesService.getRoleById(id);
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    return role;
  }

  @Post()
  @ApiOperation({ summary: 'Create new role' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async createRole(@Body() data: { name: string; description?: string; permissions: string[] }) {
    return this.rolesService.createRole(data);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update role' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async updateRole(
    @Param('id') id: string,
    @Body() data: { name?: string; description?: string; permissions?: string[] }
  ) {
    return this.rolesService.updateRole(id, data);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete role' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async deleteRole(@Param('id') id: string) {
    return this.rolesService.deleteRole(id);
  }
}
