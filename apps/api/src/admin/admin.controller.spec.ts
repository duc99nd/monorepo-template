import { Test, type TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

describe('AdminController', () => {
  let controller: AdminController;
  let adminService: AdminService;

  const mockAdminService = {
    listUsers: vi.fn(),
    getUserById: vi.fn(),
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
    listCourses: vi.fn(),
    getCourseById: vi.fn(),
    updateCourse: vi.fn(),
    deleteCourse: vi.fn(),
    listBlogPosts: vi.fn(),
    getBlogPostById: vi.fn(),
    updateBlogPost: vi.fn(),
    deleteBlogPost: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        {
          provide: AdminService,
          useValue: mockAdminService,
        },
      ],
    }).compile();

    controller = module.get<AdminController>(AdminController);
    adminService = module.get<AdminService>(AdminService);

    vi.clearAllMocks();
  });

  // ============================================
  // User Management Tests
  // ============================================

  describe('listUsers', () => {
    it('should return paginated users', async () => {
      const mockResponse = {
        users: [{ id: '1', name: 'User 1', email: 'user1@test.com' }],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockAdminService.listUsers.mockResolvedValue(mockResponse);

      const result = await controller.listUsers('1', '10', '', '');

      expect(result).toEqual(mockResponse);
      expect(adminService.listUsers).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: undefined,
        level: undefined,
      });
    });

    it('should filter by search and level', async () => {
      mockAdminService.listUsers.mockResolvedValue({ users: [], total: 0 });

      await controller.listUsers('1', '10', 'john', 'INTERMEDIATE');

      expect(adminService.listUsers).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: 'john',
        level: 'INTERMEDIATE',
      });
    });
  });

  describe('getUserById', () => {
    it('should return user details', async () => {
      const mockUser = { id: '1', name: 'User 1', email: 'user1@test.com' };
      mockAdminService.getUserById.mockResolvedValue(mockUser);

      const result = await controller.getUserById('1');

      expect(result).toEqual(mockUser);
      expect(adminService.getUserById).toHaveBeenCalledWith('1');
    });

    it('should throw NotFoundException if user not found', async () => {
      mockAdminService.getUserById.mockResolvedValue(null);

      await expect(controller.getUserById('999')).rejects.toThrow('User not found');
    });
  });

  describe('updateUser', () => {
    it('should update user', async () => {
      const mockUser = { id: '1', name: 'Updated Name' };
      mockAdminService.updateUser.mockResolvedValue(mockUser);

      const result = await controller.updateUser('1', { name: 'Updated Name' });

      expect(result).toEqual(mockUser);
      expect(adminService.updateUser).toHaveBeenCalledWith('1', { name: 'Updated Name' });
    });
  });

  describe('deleteUser', () => {
    it('should delete user', async () => {
      mockAdminService.deleteUser.mockResolvedValue({ success: true });

      const result = await controller.deleteUser('1');

      expect(result).toEqual({ success: true });
      expect(adminService.deleteUser).toHaveBeenCalledWith('1');
    });
  });

  // ============================================
  // Course Management Tests
  // ============================================

  describe('listCourses', () => {
    it('should return paginated courses', async () => {
      const mockResponse = {
        courses: [{ id: '1', title: 'Course 1' }],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockAdminService.listCourses.mockResolvedValue(mockResponse);

      const result = await controller.listCourses('1', '10');

      expect(result).toEqual(mockResponse);
    });
  });

  describe('getCourseById', () => {
    it('should return course details', async () => {
      const mockCourse = { id: '1', title: 'Course 1' };
      mockAdminService.getCourseById.mockResolvedValue(mockCourse);

      const result = await controller.getCourseById('1');

      expect(result).toEqual(mockCourse);
    });

    it('should throw NotFoundException if course not found', async () => {
      mockAdminService.getCourseById.mockResolvedValue(null);

      await expect(controller.getCourseById('999')).rejects.toThrow('Course not found');
    });
  });

  // ============================================
  // Blog Management Tests
  // ============================================

  describe('listBlogPosts', () => {
    it('should return blog posts', async () => {
      const mockResponse = {
        posts: [{ id: '1', title: 'Post 1' }],
        total: 1,
      };

      mockAdminService.listBlogPosts.mockResolvedValue(mockResponse);

      const result = await controller.listBlogPosts('0', '20');

      expect(result).toEqual(mockResponse);
      expect(adminService.listBlogPosts).toHaveBeenCalledWith({
        skip: 0,
        take: 20,
        search: undefined,
        status: undefined,
      });
    });
  });

  describe('getBlogPostById', () => {
    it('should return blog post details', async () => {
      const mockPost = { id: '1', title: 'Post 1' };
      mockAdminService.getBlogPostById.mockResolvedValue(mockPost);

      const result = await controller.getBlogPostById('1');

      expect(result).toEqual(mockPost);
    });

    it('should throw NotFoundException if post not found', async () => {
      mockAdminService.getBlogPostById.mockResolvedValue(null);

      await expect(controller.getBlogPostById('999')).rejects.toThrow('Blog post not found');
    });
  });

  describe('updateBlogPost', () => {
    it('should update blog post', async () => {
      const mockPost = { id: '1', title: 'Updated Title' };
      mockAdminService.updateBlogPost.mockResolvedValue(mockPost);

      const result = await controller.updateBlogPost('1', { title: 'Updated Title' });

      expect(result).toEqual(mockPost);
      expect(adminService.updateBlogPost).toHaveBeenCalledWith('1', { title: 'Updated Title' });
    });
  });

  describe('deleteBlogPost', () => {
    it('should delete blog post', async () => {
      mockAdminService.deleteBlogPost.mockResolvedValue({ success: true });

      const result = await controller.deleteBlogPost('1');

      expect(result).toEqual({ success: true });
      expect(adminService.deleteBlogPost).toHaveBeenCalledWith('1');
    });
  });
});
