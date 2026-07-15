import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getApplicableLeaveTypes, getLeaveTypesForBalance, syncLeaveBalancesForUser } from '@/lib/leaveEntitlements';

const prisma = new PrismaClient();

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const startDateParam = searchParams.get('startDate');
    const endDateParam = searchParams.get('endDate');

    // 1. Fetch Dropdown Entries for staff and managers
    if (!userId || userId === 'undefined' || userId.trim() === '') {
      const allUsers = await prisma.user.findMany({
        where: { role: { notIn: ['HR_ADMIN', 'SUPER_ADMIN'] } },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' }
      });
      return NextResponse.json(allUsers);
    }

    // 2. Fetch Targeted Leave Request History only
    const employeeData = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        position: true,
        employmentType: true,
        joinDate: true,
      },
    });

    if (!employeeData) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const applicableTypes = getApplicableLeaveTypes(employeeData.employmentType);

    const parsedStartDate = startDateParam ? new Date(startDateParam) : null;
    const parsedEndDate = endDateParam ? new Date(endDateParam) : null;
    const validStartDate = parsedStartDate instanceof Date && !Number.isNaN(parsedStartDate.getTime());
    const validEndDate = parsedEndDate instanceof Date && !Number.isNaN(parsedEndDate.getTime());
    const targetYear = validEndDate ? parsedEndDate.getFullYear() : validStartDate ? parsedStartDate.getFullYear() : new Date().getFullYear();
    const yearStart = new Date(targetYear, 0, 1);
    const yearEnd = new Date(targetYear, 11, 31, 23, 59, 59, 999);
    const referenceDate = validEndDate ? parsedEndDate! : validStartDate ? parsedStartDate! : new Date();

    if (employeeData.joinDate) {
      await syncLeaveBalancesForUser(prisma, userId, {
        joinDate: new Date(employeeData.joinDate),
        employmentType: employeeData.employmentType,
        referenceDate,
      } as any);
    }

    const leaveBalances = await prisma.leaveBalance.findMany({
      where: { userId, leaveType: { in: applicableTypes } },
      select: { id: true, leaveType: true, allocatedDays: true, usedDays: true, remainingDays: true, carriedForward: true }
    });

    const adjustedBalances = await Promise.all(
      leaveBalances.map(async (balance) => {
        const leaveTypes = getLeaveTypesForBalance(balance.leaveType);
        const approvedTotal = await prisma.leaveRequest.aggregate({
          _sum: { totalDays: true },
          where: {
            userId,
            status: 'APPROVED',
            leaveType: { in: leaveTypes },
            startDate: { lte: yearEnd },
            endDate: { gte: yearStart },
          },
        });
        const usedDays = Math.max(0, approvedTotal._sum?.totalDays ?? 0);
        const remainingDays = Math.max(0, balance.allocatedDays + balance.carriedForward - usedDays);
        return { ...balance, usedDays, remainingDays };
      })
    );

    const leaveRequestWhere: any = { status: 'APPROVED', userId };
    if (validStartDate && validEndDate) {
      leaveRequestWhere.startDate = { lte: parsedEndDate };
      leaveRequestWhere.endDate = { gte: parsedStartDate };
    }

    const leaveRequests = await prisma.leaveRequest.findMany({
      where: leaveRequestWhere,
      select: {
        id: true,
        leaveType: true,
        status: true,
        reason: true,
        isHalfDay: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      ...employeeData,
      leaveBalances: adjustedBalances,
      leaveRequests,
    });
  } catch (error: any) {
    console.error("❌ BACKEND ERROR RUNNING QUERY:", error.message);
    return NextResponse.json({ error: 'Database pipeline error' }, { status: 500 });
  }
}