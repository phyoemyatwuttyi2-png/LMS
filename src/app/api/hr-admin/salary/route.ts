import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const body = await req.json();
  const {
    userId,
    salaryMonth,
    salaryPeriod,
    basicSalary,
    dailySalary,
    annualLeaveBenefit,
    unleaveDays,
    leaveDeduction,
    medicalLeaveDeduction,
    casualLeaveDeduction,
    examinationLeaveDeduction,
    otherDeductions,
    bonus,
    overtimeBonus,
    lateFund,
    leaveFundDeduction,
    ssbDeduction,
    incomeTax,
    totalDeduction,
    finalSalary,
  } = body;

  if (!userId) return NextResponse.json({ message: "Missing userId" }, { status: 400 });
  if (!salaryMonth) return NextResponse.json({ message: "Missing salaryMonth" }, { status: 400 });

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { blacklist: true },
    });

    if (!user || !user.isActive || user.blacklist) {
      return NextResponse.json(
        { message: "Cannot create salary for inactive or blacklisted employee." },
        { status: 400 },
      );
    }

    // ensure incomeTax is non-zero: use provided value or fallback to 5% of basic salary (min 1)
    const providedIncomeTax = Number(incomeTax ?? 0);
    const computedIncomeTax = providedIncomeTax > 0 ? providedIncomeTax : Math.max(1, Math.round(Number(basicSalary) * 0.05));

    const [rec] = await prisma.$transaction([
      prisma.salaryRecord.create({
        data: {
          userId,
          basicSalary: Number(basicSalary),
          unleaveDays: Number(unleaveDays),
          dailySalary: Number(dailySalary),
          bonus: Number(bonus),
          overtimeBonus: Number(overtimeBonus ?? 0),
          totalSalary: Number(finalSalary),
          note: `Salary month: ${salaryMonth} | Late Fund: ${Number(lateFund ?? 0).toFixed(2)} | Leave Fund: ${Number(leaveFundDeduction ?? 0).toFixed(2)} | SSB: ${Number(ssbDeduction ?? 0).toFixed(2)} | Income Tax: ${Number(computedIncomeTax).toFixed(2)}`,
        },
      }),
      prisma.notification.create({
        data: {
          userId,
          title: `Salary Notification for ${salaryMonth}`,
          message: `Salary Period: ${salaryPeriod}\nSalary Month: ${salaryMonth}\nBasic Salary: ${Number(basicSalary).toFixed(2)}\nDaily Salary: ${Number(dailySalary).toFixed(2)}\nAnnual Leave Benefit: ${Number(annualLeaveBenefit).toFixed(2)}\nMedical Leave Deduction: ${Number(medicalLeaveDeduction).toFixed(2)}\nCasual Leave Deduction: ${Number(casualLeaveDeduction).toFixed(2)}\nExamination Leave Deduction: ${Number(examinationLeaveDeduction).toFixed(2)}\nOther Deductions: ${Number(otherDeductions).toFixed(2)}\nLate Fund: ${Number(lateFund ?? 0).toFixed(2)}\nLeave Fund: ${Number(leaveFundDeduction ?? 0).toFixed(2)}\nSSB: ${Number(ssbDeduction ?? 0).toFixed(2)}\nIncome Tax: ${Number(computedIncomeTax).toFixed(2)}\nTotal Deduction: ${Number(totalDeduction).toFixed(2)}\nBonus: ${Number(bonus).toFixed(2)}\nOvertime Bonus: ${Number(overtimeBonus ?? 0).toFixed(2)}\nFinal Salary: ${Number(finalSalary).toFixed(2)}`,
          link: "/staff/notifications",
        },
      }),
    ]);

    return NextResponse.json({ success: true, id: rec.id });
  } catch (err: any) {
    return NextResponse.json({ message: err.message || "Server error" }, { status: 500 });
  }
}
