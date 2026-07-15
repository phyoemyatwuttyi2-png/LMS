const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  try {
    // Find or create a manager
    let manager = await prisma.user.findFirst({ where: { role: 'MANAGER', isActive: true } });
    if (!manager) {
      // create department first
      const dept = await prisma.department.create({ data: { name: 'Smoke Dept', code: 'SMK' } });
      manager = await prisma.user.create({ data: { name: 'Smoke Manager', email: 'smoke-manager@example.com', role: 'MANAGER', isActive: true, departmentId: dept.id } });
      // set head
      await prisma.department.update({ where: { id: dept.id }, data: { headId: manager.id } });
      console.log('Created manager:', manager.id);
    } else {
      console.log('Found manager:', manager.id);
    }

    // Find or create an employee in manager's department
    let employee = await prisma.user.findFirst({ where: { role: 'EMPLOYEE', departmentId: manager.departmentId ?? manager.headedDepartment?.id } });
    if (!employee) {
      const deptId = manager.departmentId || (manager.headedDepartmentId || null);
      // If manager lacks department, use manager.headedDepartment or create dept
      let deptIdToUse = manager.departmentId;
      if (!deptIdToUse) {
        const d = await prisma.department.findFirst({ where: { headId: manager.id } });
        if (d) deptIdToUse = d.id;
      }
      if (!deptIdToUse) {
        const d2 = await prisma.department.create({ data: { name: 'Smoke Team', code: 'SMT' } });
        deptIdToUse = d2.id;
        await prisma.user.update({ where: { id: manager.id }, data: { departmentId: deptIdToUse } });
        await prisma.department.update({ where: { id: deptIdToUse }, data: { headId: manager.id } });
      }
      employee = await prisma.user.create({ data: { name: 'Smoke Employee', email: `smoke-employee-${Date.now()}@example.com`, role: 'EMPLOYEE', isActive: true, departmentId: deptIdToUse } });
      console.log('Created employee:', employee.id);
    } else {
      console.log('Found employee:', employee.id);
    }

    // Submit leave on behalf of employee (manager flow)
    const start = new Date();
    const end = new Date(Date.now() + 2 * 24 * 3600 * 1000);
    const leave = await prisma.leaveRequest.create({ data: { userId: employee.id, managerId: null, leaveType: 'ANNUAL', startDate: start, endDate: end, totalDays: 3, status: 'PENDING', reason: 'Smoke test leave' } });
    console.log('Created leaveRequest:', leave.id);

    // Notify HR admins
    const hrs = await prisma.user.findMany({ where: { role: 'HR_ADMIN', isActive: true } });
    if (hrs.length === 0) {
      const hr = await prisma.user.create({ data: { name: 'Smoke HR', email: `smoke-hr-${Date.now()}@example.com`, role: 'HR_ADMIN', isActive: true } });
      hrs.push(hr);
      console.log('Created HR admin:', hr.id);
    }
    const notifs = [];
    for (const h of hrs) {
      const n = await prisma.notification.create({ data: { userId: h.id, title: `Leave request by ${manager.name}`, message: `Manager submitted leave for ${employee.name}`, link: '/hr-admin/leave-requests' } });
      notifs.push(n.id);
    }
    console.log('Created notifications for HR:', notifs);

    // Submit overtime request
    const ostart = new Date();
    const oend = new Date(Date.now() + 5 * 3600 * 1000);
    const overtime = await prisma.overtimeSchedule.create({ data: { userId: employee.id, managerId: manager.id, startDateTime: ostart, endDateTime: oend, totalHours: 5, status: 'REQUESTED' } });
    console.log('Created overtimeSchedule:', overtime.id);

    const oNotifs = [];
    for (const h of hrs) {
      const n = await prisma.notification.create({ data: { userId: h.id, title: `Overtime request by ${manager.name}`, message: `Manager requested overtime for ${employee.name}`, link: '/hr-admin/overtime' } });
      oNotifs.push(n.id);
    }
    console.log('Created HR notifications for overtime:', oNotifs);

    // Summary counts
    const pendingLeaves = await prisma.leaveRequest.count({ where: { status: 'PENDING' } });
    const requestedOvertime = await prisma.overtimeSchedule.count({ where: { status: 'REQUESTED' } });
    console.log(`Pending leaves: ${pendingLeaves}, Requested overtime: ${requestedOvertime}`);

    process.exit(0);
  } catch (err) {
    console.error('Smoke test failed', err);
    process.exit(2);
  } finally {
    // prisma disconnect
    try { await prisma.$disconnect(); } catch {};
  }
}

run();
