import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

(async () => {
  try {
    const hr = await prisma.user.findFirst({ where: { username: 'HR-0001' } });
    console.log('HR-0001:', hr ? { id: hr.id, email: hr.email, username: hr.username, role: hr.role, isActive: hr.isActive } : null);

    const hrByEmail = await prisma.user.findFirst({ where: { email: 'hr@skylark.com' } });
    console.log('hr@skylark.com:', hrByEmail ? { id: hrByEmail.id, username: hrByEmail.username, role: hrByEmail.role, isActive: hrByEmail.isActive } : null);

    const superAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    console.log('SUPER_ADMIN:', superAdmin ? { id: superAdmin.id, email: superAdmin.email, username: superAdmin.username } : null);
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
})();
