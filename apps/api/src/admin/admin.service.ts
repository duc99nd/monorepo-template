import { AdminPermission } from '@/auth/permissions';
import { PrismaClient } from '@monorepo/database';
import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

interface UserListParams {
  page: number;
  limit: number;
  search?: string;
  level?: string;
}

interface UserUpdateData {
  name?: string;
  level?: string;
}

@Injectable()
export class AdminService {
  constructor(@Inject(PrismaClient) private readonly prisma: PrismaClient) {}

  // ============================================
  // Admin Management
  // ============================================

  async listAdmins() {
    return this.prisma.admin.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: {
          select: {
            id: true,
            name: true,
          },
        },
        permissions: true,
        createdAt: true,
      },
    });
  }

  async createAdmin(data: {
    email: string;
    password: string;
    name: string;
    roleId?: string;
    permissions?: string[];
  }) {
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Validate permissions if provided
    if (data.permissions) {
      const validPermissions = Object.values(AdminPermission);
      const hasInvalid = data.permissions.some(
        (p) => !validPermissions.includes(p as AdminPermission)
      );
      if (hasInvalid) {
        throw new Error('Invalid permissions provided');
      }
    }

    return this.prisma.admin.create({
      data: {
        email: data.email,
        password: hashedPassword,
        name: data.name,
        roleId: data.roleId,
        permissions: data.permissions,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });
  }

  async updateAdmin(
    id: string,
    data: {
      name?: string;
      roleId?: string;
      permissions?: string[];
      password?: string;
    }
  ) {
    const updateData: Record<string, unknown> = {};

    if (data.name) updateData.name = data.name;
    if (data.roleId) updateData.roleId = data.roleId; // Can be null to remove role
    if (data.permissions) updateData.permissions = data.permissions;
    if (data.password) {
      updateData.password = await bcrypt.hash(data.password, 10);
    }

    // Validate permissions if provided
    if (data.permissions) {
      const validPermissions = Object.values(AdminPermission);
      const hasInvalid = data.permissions.some(
        (p) => !validPermissions.includes(p as AdminPermission)
      );
      if (hasInvalid) {
        throw new Error('Invalid permissions provided');
      }
    }

    return this.prisma.admin.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        permissions: true,
      },
    });
  }

  async deleteAdmin(id: string) {
    return this.prisma.admin.delete({
      where: { id },
    });
  }

  // ============================================
  // User Management
  // ============================================

  async listUsers(params: UserListParams) {
    const { page, limit, search, level } = params;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (level) {
      where.level = level;
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          level: true,
          status: true,
          statusReason: true,
          deletedAt: true,
          createdAt: true,
          _count: {
            select: {
              wordProgress: true,
              courseEnrollments: true,
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUserById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        level: true,
        locale: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            wordProgress: true,
            courseEnrollments: true,
          },
        },
        wordProgress: {
          select: { box: true },
          take: 100,
        },
        courseEnrollments: {
          include: {
            course: {
              select: { title: true, slug: true },
            },
          },
          take: 10,
        },
        badges: {
          select: { badgeType: true, earnedAt: true },
          orderBy: { earnedAt: 'desc' },
          take: 10,
        },
      },
    });

    return user;
  }

  async updateUser(id: string, data: UserUpdateData) {
    const updateData: Record<string, unknown> = {};

    if (data.name !== undefined) {
      updateData.name = data.name;
    }

    if (data.level !== undefined) {
      updateData.level = data.level;
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        level: true,
        updatedAt: true,
      },
    });

    return user;
  }

  async deleteUser(id: string) {
    // Delete related data first (Prisma doesn't cascade by default for some relations)
    await this.prisma.$transaction([
      this.prisma.userWordProgress.deleteMany({ where: { userId: id } }),
      this.prisma.courseEnrollment.deleteMany({ where: { userId: id } }),
      this.prisma.userBadge.deleteMany({ where: { userId: id } }),
      this.prisma.userGrammarProfile.deleteMany({ where: { userId: id } }),
      this.prisma.userGrammarSrs.deleteMany({ where: { userId: id } }),
      this.prisma.userLearningPath.deleteMany({ where: { userId: id } }),
      this.prisma.userWordlist.deleteMany({ where: { userId: id } }),
      this.prisma.examResult.deleteMany({ where: { userId: id } }),
      this.prisma.courseReview.deleteMany({ where: { userId: id } }),
      this.prisma.blogComment.deleteMany({ where: { userId: id } }),
      this.prisma.notification.deleteMany({ where: { userId: id } }),
      this.prisma.pushSubscription.deleteMany({ where: { userId: id } }),
      this.prisma.userActivity.deleteMany({ where: { userId: id } }),
      this.prisma.user.delete({ where: { id } }),
    ]);

    return { success: true, message: 'User deleted successfully' };
  }

  async banUser(id: string, reason: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        status: 'BANNED',
        statusReason: reason,
        deletedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        statusReason: true,
      },
    });
  }

  async deactivateUser(id: string, reason: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        status: 'DEACTIVATED',
        statusReason: reason,
        deletedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        statusReason: true,
      },
    });
  }

  async reactivateUser(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        statusReason: null,
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
      },
    });
  }

  // ============================================
  // Course Management
  // ============================================

  async listCourses(params: { page: number; limit: number; search?: string; level?: string }) {
    const { page, limit, search, level } = params;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (level) {
      where.level = level;
    }

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          level: true,
          lessonCount: true,
          enrollments: true,
          published: true,
          thumbnail: true,
          createdAt: true,
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      courses: courses.map((c) => ({
        ...c,
        status: c.published ? 'PUBLISHED' : 'DRAFT',
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getCourseById(id: string) {
    return this.prisma.course.findUnique({
      where: { id },
      include: {
        lessons: {
          take: 20,
        },
        _count: {
          select: {
            courseEnrollments: true,
            reviews: true,
          },
        },
      },
    });
  }

  async updateCourse(
    id: string,
    data: { title?: string; description?: string; published?: boolean; level?: string }
  ) {
    const updateData: Record<string, unknown> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.published !== undefined) updateData.published = data.published;
    if (data.level !== undefined) updateData.level = data.level;

    return this.prisma.course.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteCourse(id: string) {
    await this.prisma.$transaction([
      this.prisma.courseEnrollment.deleteMany({ where: { courseId: id } }),
      this.prisma.courseReview.deleteMany({ where: { courseId: id } }),
      this.prisma.courseLesson.deleteMany({ where: { courseId: id } }),
      this.prisma.course.delete({ where: { id } }),
    ]);

    return { success: true, message: 'Course deleted successfully' };
  }

  // ============================================
  // Blog Management
  // ============================================

  async listBlogPosts(params: { skip: number; take: number; search?: string; status?: string }) {
    const { skip, take, search, status } = params;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const [posts, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          status: true,
          featured: true,
          views: true,
          categoryId: true,
          createdAt: true,
          publishedAt: true,
        },
      }),
      this.prisma.blogPost.count({ where }),
    ]);

    return { posts, total };
  }

  async getBlogPostById(id: string) {
    return this.prisma.blogPost.findUnique({
      where: { id },
      include: {
        category: true,
        _count: {
          select: { comments: true },
        },
      },
    });
  }

  async updateBlogPost(
    id: string,
    data: { title?: string; content?: string; status?: string; featured?: boolean }
  ) {
    const updateData: Record<string, unknown> = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.content !== undefined) updateData.content = data.content;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.featured !== undefined) updateData.featured = data.featured;

    // Set publishedAt when status changes to PUBLISHED
    if (data.status === 'PUBLISHED') {
      updateData.publishedAt = new Date();
    }

    return this.prisma.blogPost.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteBlogPost(id: string) {
    await this.prisma.$transaction([
      this.prisma.blogComment.deleteMany({ where: { postId: id } }),
      this.prisma.blogPost.delete({ where: { id } }),
    ]);

    return { success: true, message: 'Blog post deleted successfully' };
  }

  // ============================================
  // Community Management
  // ============================================

  async getCommunityPendingPosts(params: { skip: number; take: number }) {
    const { skip, take } = params;

    const [posts, total] = await Promise.all([
      this.prisma.communityPost.findMany({
        where: { isHidden: true, isPinned: false }, // Using isHidden=true as "pending" state
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          category: {
            select: {
              name: true,
              slug: true,
            },
          },
          _count: {
            select: {
              comments: true,
            },
          },
        },
      }),
      this.prisma.communityPost.count({
        where: { isHidden: true, isPinned: false },
      }),
    ]);

    return { posts, total };
  }

  async getAllCommunityPosts(params: {
    skip: number;
    take: number;
    isHidden?: boolean;
    search?: string;
  }) {
    const { skip, take, isHidden, search } = params;

    const where: Record<string, unknown> = {};

    if (isHidden !== undefined) {
      where.isHidden = isHidden;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [posts, total] = await Promise.all([
      this.prisma.communityPost.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          category: {
            select: {
              name: true,
              slug: true,
            },
          },
        },
      }),
      this.prisma.communityPost.count({ where }),
    ]);

    return { posts, total };
  }

  async approveCommunityPost(id: string) {
    const post = await this.prisma.communityPost.update({
      where: { id },
      data: {
        isHidden: false, // Approve by making visible
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // TODO: Send notification to post author
    // Requires NotificationsService injection

    return post;
  }

  async rejectCommunityPost(id: string, reason?: string) {
    const post = await this.prisma.communityPost.update({
      where: { id },
      data: {
        isHidden: true,
        // Could store rejection reason in a separate field or notes
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // TODO: Send notification to post author with reason
    // Requires NotificationsService injection

    return { post, reason };
  }

  async hideCommunityPost(id: string) {
    return this.prisma.communityPost.update({
      where: { id },
      data: { isHidden: true },
    });
  }

  async deleteCommunityPost(id: string) {
    await this.prisma.$transaction([
      this.prisma.communityComment.deleteMany({ where: { postId: id } }),
      this.prisma.postReaction.deleteMany({ where: { postId: id } }),
      this.prisma.postBookmark.deleteMany({ where: { postId: id } }),
      this.prisma.postReport.deleteMany({ where: { postId: id } }),
      this.prisma.communityPost.delete({ where: { id } }),
    ]);

    return { success: true, message: 'Community post deleted successfully' };
  }

  // Category Management
  async createCommunityCategory(data: {
    name: string;
    nameVi?: string;
    slug: string;
    description?: string;
    icon?: string;
    color?: string;
    parentId?: string;
  }) {
    // Get the highest order value
    const lastCategory = await this.prisma.communityCategory.findFirst({
      orderBy: { order: 'desc' },
      select: { order: true },
    });

    const order = (lastCategory?.order ?? -1) + 1;

    return this.prisma.communityCategory.create({
      data: {
        ...data,
        order,
      },
    });
  }

  async updateCommunityCategory(
    id: string,
    data: {
      name?: string;
      nameVi?: string;
      description?: string;
      icon?: string;
      color?: string;
      parentId?: string; // Corrected: Was missing in method signature in some versions, ensuring it's here
    }
  ) {
    return this.prisma.communityCategory.update({
      where: { id },
      data,
    });
  }

  async deleteCommunityCategory(id: string) {
    const category = await this.prisma.communityCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: { posts: true },
        },
      },
    });

    if (!category) {
      throw new Error('Category not found');
    }

    if (category._count.posts > 0) {
      throw new Error(
        `Cannot delete category with ${category._count.posts} posts. Please reassign or delete the posts first.`
      );
    }

    await this.prisma.communityCategory.delete({
      where: { id },
    });

    return { success: true, message: 'Category deleted successfully' };
  }

  async listCommunityCategories() {
    return this.prisma.communityCategory.findMany({
      orderBy: { order: 'asc' },
      include: {
        _count: {
          select: { posts: true },
        },
      },
    });
  }

  async reorderCommunityCategories(categoryIds: string[]) {
    const updates = categoryIds.map((id, index) =>
      this.prisma.communityCategory.update({
        where: { id },
        data: { order: index },
      })
    );

    await this.prisma.$transaction(updates);

    return { success: true, message: 'Categories reordered successfully' };
  }
}
