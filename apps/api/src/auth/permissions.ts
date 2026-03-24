export enum AdminPermission {
  // User Management
  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write', // Edit basics
  USERS_DELETE = 'users:delete',

  // Blog Management
  BLOG_READ = 'blog:read',
  BLOG_WRITE = 'blog:write',
  BLOG_PUBLISH = 'blog:publish',
  BLOG_DELETE = 'blog:delete',

  // Course Management
  COURSES_READ = 'courses:read',
  COURSES_WRITE = 'courses:write', // Create/Edit content
  COURSES_PUBLISH = 'courses:publish', // Approve/Publish
  COURSES_DELETE = 'courses:delete',

  // Community Management
  COMMUNITY_READ = 'community:read',
  COMMUNITY_MODERATE = 'community:moderate', // Hide/Delete posts, approve permissions
  COMMUNITY_CATEGORIES = 'community:categories', // Manage categories

  // System
  SYSTEM_SETTINGS = 'system:settings', // Manage Roles and Admins
}
