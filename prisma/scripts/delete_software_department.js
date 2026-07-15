const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const targetName = 'Software Department';
  console.log('Searching for department:', targetName);

  const dept = await prisma.department.findUnique({ where: { name: targetName } });
  let users = [];

  if (dept) {
    console.log('Found department id:', dept.id);
    users = await prisma.user.findMany({ where: { OR: [{ departmentId: dept.id }, { departmentName: targetName }] } });
  } else {
    console.log('Department not found by name; searching users by departmentName fallback');
    users = await prisma.user.findMany({ where: { departmentName: targetName } });
  }

  if (users.length === 0) {
    console.log('No users found for', targetName);
  } else {
    const userIds = users.map((u) => u.id);
    const employeeIds = users.map((u) => u.employeeId).filter(Boolean);

    console.log('Users to delete:', userIds.length);

    // Delete dependent records where user is owner
    const lr = await prisma.leaveRequest.deleteMany({ where: { userId: { in: userIds } } });
    console.log('Deleted leave requests owned by users:', lr.count);

    const lb = await prisma.leaveBalance.deleteMany({ where: { userId: { in: userIds } } });
    console.log('Deleted leave balances owned by users:', lb.count);

    const rs = await prisma.reportSubmission.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { managerId: { in: userIds } }] } });
    console.log('Deleted report submissions related to users:', rs.count);

    const sr = await prisma.salaryRecord.deleteMany({ where: { userId: { in: userIds } } });
    console.log('Deleted salary records for users:', sr.count);

    const nt = await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    console.log('Deleted notifications for users:', nt.count);

    const ot = await prisma.overtimeSchedule.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { managerId: { in: userIds } }] } });
    console.log('Deleted overtime schedules related to users:', ot.count);

    // Remove audit logs created by these users
    const al = await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    console.log('Deleted audit logs by users:', al.count);

    // Remove employee records matching employeeIds
    if (employeeIds.length > 0) {
      const er = await prisma.employeeRecord.deleteMany({ where: { employeeId: { in: employeeIds } } });
      console.log('Deleted employee records:', er.count);
    }

    // For leave requests where these users were managers, detach manager to avoid orphan refs
    const lrMgr = await prisma.leaveRequest.updateMany({ where: { managerId: { in: userIds } }, data: { managerId: null } });
    console.log('Cleared managerId on leave requests:', lrMgr.count);

    // Finally delete the users themselves
    const du = await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    console.log('Deleted users:', du.count);
  }

  // Delete department record if exists
  if (dept) {
    try {
      await prisma.department.delete({ where: { id: dept.id } });
      console.log('Deleted department:', dept.id);
    } catch (e) {
      console.error('Failed to delete department:', e.message);
    }
  }

  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
