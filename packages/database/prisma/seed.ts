import { PrismaClient, Role, CompanyStatus, TaskStatus, TaskPriority } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Create Super Admin
  const hashedPassword = await bcrypt.hash('Admin@123', 10);
  
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@abhayapulse.com' },
    update: {},
    create: {
      email: 'admin@abhayapulse.com',
      password: hashedPassword,
      firstName: 'Super',
      lastName: 'Admin',
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
  });
  console.log('✅ Super Admin created:', superAdmin.email);

  // Create sample companies
  const company1 = await prisma.company.upsert({
    where: { code: 'TECH-001' },
    update: {},
    create: {
      name: 'TechCorp Solutions',
      code: 'TECH-001',
      description: 'Leading technology solutions provider',
      status: CompanyStatus.ACTIVE,
    },
  });
  console.log('✅ Company created:', company1.name);

  const company2 = await prisma.company.upsert({
    where: { code: 'FIN-001' },
    update: {},
    create: {
      name: 'FinanceHub Ltd',
      code: 'FIN-001',
      description: 'Financial services and consulting',
      status: CompanyStatus.ACTIVE,
    },
  });
  console.log('✅ Company created:', company2.name);

  // Create Managing Director (Abhaya) - has same access as Super Admin
  const managingDirector = await prisma.user.upsert({
    where: { email: 'abhaya@abhayapulse.com' },
    update: {},
    create: {
      email: 'abhaya@abhayapulse.com',
      password: hashedPassword,
      firstName: 'Abhaya',
      lastName: 'Kumar',
      role: Role.ADMIN,
      isActive: true,
    },
  });
  console.log('✅ Managing Director created:', managingDirector.email);

  // Create Manager
  const manager = await prisma.user.upsert({
    where: { email: 'manager@techcorp.com' },
    update: {},
    create: {
      email: 'manager@techcorp.com',
      password: hashedPassword,
      firstName: 'Sarah',
      lastName: 'Johnson',
      role: Role.MANAGER,
      isActive: true,
      companyId: company1.id,
    },
  });
  console.log('✅ Manager created:', manager.email);

  // Create Team
  const team = await prisma.team.upsert({
    where: { managerId: manager.id },
    update: {},
    create: {
      name: 'Development Team',
      description: 'Core development team',
      companyId: company1.id,
      managerId: manager.id,
    },
  });
  console.log('✅ Team created:', team.name);

  // Create Associates
  const associates = [];
  for (let i = 1; i <= 3; i++) {
    const associate = await prisma.user.upsert({
      where: { email: `associate${i}@techcorp.com` },
      update: {},
      create: {
        email: `associate${i}@techcorp.com`,
        password: hashedPassword,
        firstName: `Associate`,
        lastName: `${i}`,
        role: Role.ASSOCIATE,
        isActive: true,
        companyId: company1.id,
        teamId: team.id,
      },
    });
    associates.push(associate);
    console.log('✅ Associate created:', associate.email);
  }

  // Create sample tasks
  const taskData = [
    {
      title: 'Complete project documentation',
      description: 'Write comprehensive documentation for the new API endpoints',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      progress: 60,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Review code changes',
      description: 'Review pull requests for the authentication module',
      status: TaskStatus.PENDING,
      priority: TaskPriority.MEDIUM,
      progress: 0,
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    },
    {
      title: 'Fix login bug',
      description: 'Investigate and fix the reported login issue on mobile devices',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.CRITICAL,
      progress: 100,
      dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      completedAt: new Date(),
    },
  ];

  for (let i = 0; i < taskData.length; i++) {
    const task = await prisma.task.create({
      data: {
        ...taskData[i],
        companyId: company1.id,
        creatorId: manager.id,
        assigneeId: associates[i % associates.length].id,
      },
    });
    console.log('✅ Task created:', task.title);
  }

  console.log('🎉 Seed completed successfully!');
  console.log('\n📋 Login credentials:');
  console.log('Super Admin: admin@abhayapulse.com / Admin@123');
  console.log('Managing Director: abhaya@abhayapulse.com / Admin@123');
  console.log('Manager: manager@techcorp.com / Admin@123');
  console.log('Associates: associate1-3@techcorp.com / Admin@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
