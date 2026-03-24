import { prisma } from '../src/client';

async function main() {
  console.log('🌱 Starting seed...');

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin',
      password: '$2b$10$placeholder', // Change this
      role: 'ADMIN',
      emailVerified: true,
    },
  });

  console.log(`👤 Created admin user: ${admin.email}`);

  // Create notification templates
  const templates = [
    {
      key: 'welcome',
      type: 'SYSTEM' as const,
      titleEn: 'Welcome!',
      titleVi: 'Chào mừng!',
      messageEn: 'Welcome to our platform. We are glad to have you!',
      messageVi: 'Chào mừng bạn đến với nền tảng của chúng tôi!',
    },
    {
      key: 'password_changed',
      type: 'SYSTEM' as const,
      titleEn: 'Password Changed',
      titleVi: 'Đổi mật khẩu',
      messageEn: 'Your password has been successfully changed.',
      messageVi: 'Mật khẩu của bạn đã được thay đổi thành công.',
    },
  ];

  for (const template of templates) {
    await prisma.notificationTemplate.upsert({
      where: { key: template.key },
      update: template,
      create: template,
    });
  }

  console.log(`📋 Created ${templates.length} notification templates`);
  console.log('✅ Seed completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
