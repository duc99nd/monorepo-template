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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AdminNotificationsService,
  type CreateBroadcastDto,
  type UpdateBroadcastDto,
  type UpdateTemplateDto,
} from './admin-notifications.service';
import { AdminService } from './admin.service';

@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly adminService: AdminService,
    @Inject(AdminNotificationsService)
    private readonly adminNotificationsService: AdminNotificationsService
  ) {}

  // ============================================
  // Admin Management
  // ============================================

  @Get('admins')
  @ApiOperation({ summary: 'List all admins' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async listAdmins() {
    return this.adminService.listAdmins();
  }

  @Post('admins')
  @ApiOperation({ summary: 'Create new admin' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async createAdmin(
    @Body()
    data: {
      email: string;
      password: string;
      name: string;
      roleId?: string;
      permissions?: string[];
    }
  ) {
    return this.adminService.createAdmin(data);
  }

  @Put('admins/:id')
  @ApiOperation({ summary: 'Update admin' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async updateAdmin(
    @Param('id') id: string,
    @Body()
    data: {
      name?: string;
      roleId?: string;
      permissions?: string[];
      password?: string;
    }
  ) {
    return this.adminService.updateAdmin(id, data);
  }

  @Delete('admins/:id')
  @ApiOperation({ summary: 'Delete admin' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async deleteAdmin(@Param('id') id: string) {
    return this.adminService.deleteAdmin(id);
  }

  // ============================================
  // User Management
  // ============================================

  @Get('users')
  @ApiOperation({ summary: 'List all users with pagination and filtering' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'level', required: false, type: String })
  @RequirePermissions(AdminPermission.USERS_READ)
  async listUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('level') level?: string
  ) {
    return this.adminService.listUsers({
      page: page ? Number.parseInt(page) : 1,
      limit: limit ? Number.parseInt(limit) : 10,
      search: search || undefined,
      level: level || undefined,
    });
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details by ID' })
  @RequirePermissions(AdminPermission.USERS_READ)
  async getUserById(@Param('id') id: string) {
    const user = await this.adminService.getUserById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  @Put('users/:id')
  @ApiOperation({ summary: 'Update user by ID' })
  @RequirePermissions(AdminPermission.USERS_WRITE)
  async updateUser(@Param('id') id: string, @Body() data: { name?: string; level?: string }) {
    return this.adminService.updateUser(id, data);
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Delete user by ID' })
  @RequirePermissions(AdminPermission.USERS_DELETE)
  async deleteUser(@Param('id') id: string) {
    return this.adminService.deleteUser(id);
  }

  @Put('users/:id/ban')
  @ApiOperation({ summary: 'Ban user by ID' })
  @RequirePermissions(AdminPermission.USERS_WRITE)
  async banUser(@Param('id') id: string, @Body() body: { reason: string }) {
    return this.adminService.banUser(id, body.reason);
  }

  @Put('users/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate user by ID' })
  @RequirePermissions(AdminPermission.USERS_WRITE)
  async deactivateUser(@Param('id') id: string, @Body() body: { reason: string }) {
    return this.adminService.deactivateUser(id, body.reason);
  }

  @Put('users/:id/reactivate')
  @ApiOperation({ summary: 'Reactivate user by ID (unban or undeactivate)' })
  @RequirePermissions(AdminPermission.USERS_WRITE)
  async reactivateUser(@Param('id') id: string) {
    return this.adminService.reactivateUser(id);
  }

  // ============================================
  // Course Management
  // ============================================

  @Get('courses')
  @ApiOperation({ summary: 'List all courses with pagination and filtering' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'level', required: false, type: String })
  @RequirePermissions(AdminPermission.COURSES_READ)
  async listCourses(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('level') level?: string
  ) {
    return this.adminService.listCourses({
      page: page ? Number.parseInt(page) : 1,
      limit: limit ? Number.parseInt(limit) : 10,
      search: search || undefined,
      level: level || undefined,
    });
  }

  @Get('courses/:id')
  @ApiOperation({ summary: 'Get course details by ID' })
  @RequirePermissions(AdminPermission.COURSES_READ)
  async getCourseById(@Param('id') id: string) {
    const course = await this.adminService.getCourseById(id);
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  @Put('courses/:id')
  @ApiOperation({ summary: 'Update course by ID' })
  @RequirePermissions(AdminPermission.COURSES_WRITE)
  async updateCourse(
    @Param('id') id: string,
    @Body() data: { title?: string; description?: string; published?: boolean; level?: string }
  ) {
    return this.adminService.updateCourse(id, data);
  }

  @Delete('courses/:id')
  @ApiOperation({ summary: 'Delete course by ID' })
  @RequirePermissions(AdminPermission.COURSES_DELETE)
  async deleteCourse(@Param('id') id: string) {
    return this.adminService.deleteCourse(id);
  }

  // ============================================
  // Blog Management
  // ============================================

  @Get('blog')
  @ApiOperation({ summary: 'List all blog posts (including drafts)' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @RequirePermissions(AdminPermission.BLOG_READ)
  async listBlogPosts(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('search') search?: string,
    @Query('status') status?: string
  ) {
    return this.adminService.listBlogPosts({
      skip: skip ? Number.parseInt(skip) : 0,
      take: take ? Number.parseInt(take) : 20,
      search: search || undefined,
      status: status || undefined,
    });
  }

  @Get('blog/:id')
  @ApiOperation({ summary: 'Get blog post by ID' })
  @RequirePermissions(AdminPermission.BLOG_READ)
  async getBlogPostById(@Param('id') id: string) {
    const post = await this.adminService.getBlogPostById(id);
    if (!post) {
      throw new NotFoundException('Blog post not found');
    }
    return post;
  }

  @Put('blog/:id')
  @ApiOperation({ summary: 'Update blog post by ID' })
  @RequirePermissions(AdminPermission.BLOG_WRITE)
  async updateBlogPost(
    @Param('id') id: string,
    @Body() data: { title?: string; content?: string; status?: string; featured?: boolean }
  ) {
    return this.adminService.updateBlogPost(id, data);
  }

  @Delete('blog/:id')
  @ApiOperation({ summary: 'Delete blog post by ID' })
  @RequirePermissions(AdminPermission.BLOG_DELETE)
  async deleteBlogPost(@Param('id') id: string) {
    return this.adminService.deleteBlogPost(id);
  }

  // ============================================
  // Community Moderation
  // ============================================

  @Get('community/posts/pending')
  @ApiOperation({ summary: 'Get pending community posts' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @RequirePermissions(AdminPermission.COMMUNITY_MODERATE)
  async getCommunityPendingPosts(@Query('skip') skip?: string, @Query('take') take?: string) {
    return this.adminService.getCommunityPendingPosts({
      skip: skip ? Number.parseInt(skip) : 0,
      take: take ? Number.parseInt(take) : 20,
    });
  }

  @Get('community/posts')
  @ApiOperation({ summary: 'List all community posts (admin view)' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'isHidden', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  @RequirePermissions(AdminPermission.COMMUNITY_READ)
  async getAllCommunityPosts(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('isHidden') isHidden?: string,
    @Query('search') search?: string
  ) {
    return this.adminService.getAllCommunityPosts({
      skip: skip ? Number.parseInt(skip) : 0,
      take: take ? Number.parseInt(take) : 20,
      isHidden: isHidden ? isHidden === 'true' : undefined,
      search,
    });
  }

  @Put('community/posts/:id/approve')
  @ApiOperation({ summary: 'Approve a community post' })
  @RequirePermissions(AdminPermission.COMMUNITY_MODERATE)
  async approveCommunityPost(@Param('id') id: string) {
    return this.adminService.approveCommunityPost(id);
  }

  @Put('community/posts/:id/reject')
  @ApiOperation({ summary: 'Reject a community post' })
  @RequirePermissions(AdminPermission.COMMUNITY_MODERATE)
  async rejectCommunityPost(@Param('id') id: string, @Body() body: { reason?: string }) {
    return this.adminService.rejectCommunityPost(id, body.reason);
  }

  @Put('community/posts/:id/hide')
  @ApiOperation({ summary: 'Hide a community post' })
  @RequirePermissions(AdminPermission.COMMUNITY_MODERATE)
  async hideCommunityPost(@Param('id') id: string) {
    return this.adminService.hideCommunityPost(id);
  }

  @Delete('community/posts/:id')
  @ApiOperation({ summary: 'Delete a community post' })
  @RequirePermissions(AdminPermission.COMMUNITY_MODERATE)
  async deleteCommunityPost(@Param('id') id: string) {
    return this.adminService.deleteCommunityPost(id);
  }

  // ============================================
  // Community Categories (Admin)
  // ============================================

  @Get('community/categories')
  @ApiOperation({ summary: 'List community categories' })
  @RequirePermissions(AdminPermission.COMMUNITY_CATEGORIES)
  async listCommunityCategories() {
    return this.adminService.listCommunityCategories();
  }

  @Post('community/categories')
  @ApiOperation({ summary: 'Create community category' })
  @RequirePermissions(AdminPermission.COMMUNITY_CATEGORIES)
  async createCommunityCategory(
    @Body()
    data: {
      name: string;
      nameVi?: string;
      slug: string;
      description?: string;
      icon?: string;
      color?: string;
      parentId?: string;
    }
  ) {
    return this.adminService.createCommunityCategory(data);
  }

  @Put('community/categories/:id')
  @ApiOperation({ summary: 'Update community category' })
  @RequirePermissions(AdminPermission.COMMUNITY_CATEGORIES)
  async updateCommunityCategory(
    @Param('id') id: string,
    @Body()
    data: {
      name?: string;
      nameVi?: string;
      description?: string;
      icon?: string;
      color?: string;
      parentId?: string;
    }
  ) {
    return this.adminService.updateCommunityCategory(id, data);
  }

  @Delete('community/categories/:id')
  @ApiOperation({ summary: 'Delete community category' })
  @RequirePermissions(AdminPermission.COMMUNITY_CATEGORIES)
  async deleteCommunityCategory(@Param('id') id: string) {
    return this.adminService.deleteCommunityCategory(id);
  }

  @Put('community/categories/reorder')
  @ApiOperation({ summary: 'Reorder community categories' })
  @RequirePermissions(AdminPermission.COMMUNITY_CATEGORIES)
  async reorderCommunityCategories(@Body() body: { categoryIds: string[] }) {
    return this.adminService.reorderCommunityCategories(body.categoryIds);
  }

  // ============================================
  // Notification Templates (Multi-language)
  // ============================================

  @Get('notification-templates')
  @ApiOperation({ summary: 'List all notification templates' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async listNotificationTemplates() {
    return this.adminNotificationsService.listTemplates();
  }

  @Get('notification-templates/:type')
  @ApiOperation({ summary: 'Get notification template by type' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async getNotificationTemplate(@Param('type') type: string) {
    return this.adminNotificationsService.getTemplate(type);
  }

  @Put('notification-templates/:type')
  @ApiOperation({ summary: 'Update notification template (multi-language)' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async updateNotificationTemplate(@Param('type') type: string, @Body() data: UpdateTemplateDto) {
    return this.adminNotificationsService.updateTemplate(type, data);
  }

  // ============================================
  // Admin Broadcast Notifications (Multi-language)
  // ============================================

  @Get('notifications')
  @ApiOperation({ summary: 'List broadcast notifications' })
  @ApiQuery({ name: 'skip', required: false, type: Number })
  @ApiQuery({ name: 'take', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, type: String })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async listBroadcasts(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('status') status?: string
  ) {
    return this.adminNotificationsService.listBroadcasts({
      skip: skip ? Number.parseInt(skip) : 0,
      take: take ? Number.parseInt(take) : 20,
      status: status || undefined,
    });
  }

  @Get('notifications/:id')
  @ApiOperation({ summary: 'Get broadcast notification by ID' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async getBroadcast(@Param('id') id: string) {
    return this.adminNotificationsService.getBroadcast(id);
  }

  @Post('notifications')
  @ApiOperation({ summary: 'Create broadcast notification (multi-language)' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async createBroadcast(@Body() data: CreateBroadcastDto) {
    return this.adminNotificationsService.createBroadcast(data);
  }

  @Put('notifications/:id')
  @ApiOperation({ summary: 'Update broadcast (cannot update if already sent)' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async updateBroadcast(@Param('id') id: string, @Body() data: UpdateBroadcastDto) {
    return this.adminNotificationsService.updateBroadcast(id, data);
  }

  @Delete('notifications/:id')
  @ApiOperation({ summary: 'Delete broadcast (cannot delete if already sent)' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async deleteBroadcast(@Param('id') id: string) {
    return this.adminNotificationsService.deleteBroadcast(id);
  }

  @Post('notifications/:id/send')
  @ApiOperation({ summary: 'Send broadcast immediately' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async sendBroadcast(@Param('id') id: string) {
    return this.adminNotificationsService.sendBroadcast(id);
  }

  @Post('notifications/:id/cancel')
  @ApiOperation({ summary: 'Cancel a scheduled broadcast' })
  @RequirePermissions(AdminPermission.SYSTEM_SETTINGS)
  async cancelBroadcast(@Param('id') id: string) {
    return this.adminNotificationsService.cancelBroadcast(id);
  }
}
