"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import sendEmail from "@/lib/mailer";
import { isHrHeadOfDepartment, isHrUser } from "@/lib/session";

export async function createHrReport(_prevState: unknown, formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    throw new Error("Unauthorized");
  }

  const hrUser = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!hrUser) {
    throw new Error("User not found");
  }

  const isHod = await isHrHeadOfDepartment(session);
  const targetRole = isHod ? "SUPER_ADMIN" : "HR_HOD";
  let approver = await prisma.user.findFirst({ where: { role: targetRole, isActive: true }, orderBy: { createdAt: "asc" } });
  if (!approver && targetRole === "HR_HOD") {
    approver = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true }, orderBy: { createdAt: "asc" } });
  }

  if (!approver) {
    throw new Error(`No ${targetRole.replace("_", " ")} available for approval.`);
  }

  const title = (formData.get("title") as string)?.trim() || "HR report";
  const description = (formData.get("description") as string)?.trim() || null;
  const reportType = (formData.get("reportType") as string)?.trim() || "GENERAL";
  const reportingPeriodLabel = (formData.get("reportingPeriodLabel") as string)?.trim() || reportType;
  const reportingPeriodStart = formData.get("reportingPeriodStart") ? new Date(formData.get("reportingPeriodStart") as string) : null;
  const reportingPeriodEnd = formData.get("reportingPeriodEnd") ? new Date(formData.get("reportingPeriodEnd") as string) : null;
  const departmentName = (formData.get("departmentName") as string)?.trim() || hrUser.departmentName || null;
  const teamName = (formData.get("teamName") as string)?.trim() || null;
  const workCompleted = (formData.get("workCompleted") as string)?.trim() || null;
  const teamPerformanceSummary = (formData.get("teamPerformanceSummary") as string)?.trim() || null;
  const tasksAccomplished = (formData.get("tasksAccomplished") as string)?.trim() || null;
  const ongoingTasks = (formData.get("ongoingTasks") as string)?.trim() || null;
  const challenges = (formData.get("challenges") as string)?.trim() || null;
  const solutionsImplemented = (formData.get("solutionsImplemented") as string)?.trim() || null;
  const upcomingPlans = (formData.get("upcomingPlans") as string)?.trim() || null;
  const additionalNotes = (formData.get("additionalNotes") as string)?.trim() || null;

  const rawMulti = (formData.getAll("reportFiles[]") as File[]) || [];
  const rawSingle = (formData.get("reportFile") as File | null) || null;
  const files: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];

  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await fs.mkdir(uploadDir, { recursive: true });
  const savedPaths: string[] = [];
  for (const file of files) {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const filePath = path.join(uploadDir, filename);
    await fs.writeFile(filePath, Buffer.from(await file.arrayBuffer()));
    savedPaths.push(`/uploads/reports/${filename}`);
  }
  const filePathValue = savedPaths.length === 1 ? savedPaths[0] : savedPaths.length > 0 ? JSON.stringify(savedPaths) : "";

  const created = await prisma.reportSubmission.create({
    data: {
      userId: hrUser.id,
      managerId: approver.id,
      title,
      description,
      reportType,
      reportingPeriodStart: reportingPeriodStart || undefined,
      reportingPeriodEnd: reportingPeriodEnd || undefined,
      reportingPeriodLabel: reportingPeriodLabel || undefined,
      departmentName: departmentName || undefined,
      teamName: teamName || undefined,
      workCompleted: workCompleted || undefined,
      teamPerformanceSummary: teamPerformanceSummary || undefined,
      tasksAccomplished: tasksAccomplished || undefined,
      ongoingTasks: ongoingTasks || undefined,
      challenges: challenges || undefined,
      solutionsImplemented: solutionsImplemented || undefined,
      upcomingPlans: upcomingPlans || undefined,
      additionalNotes: additionalNotes || undefined,
      filePath: filePathValue,
      status: "SUBMITTED",
      submissionDate: new Date(),
    },
  });

  const notificationLink = targetRole === "SUPER_ADMIN" ? "/super-admin/manager/reports" : "/hr-admin/approvals";
  await prisma.notification.create({
    data: {
      userId: approver.id,
      title: `New HR report submitted by ${hrUser.name}`,
      message: `${hrUser.name} submitted an HR report for your review.`,
      link: notificationLink,
    },
  });

  try {
    if (approver.email) {
      await sendEmail({
        to: approver.email,
        subject: `HR report submitted by ${hrUser.name}`,
        text: `${hrUser.name} submitted an HR report. Review it here: ${process.env.APP_URL || "http://localhost:3000"}${notificationLink}`,
      });
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Failed to send HR report notification email", err);
  }

  revalidatePath("/hr-admin/reports");
  if (targetRole === "SUPER_ADMIN") {
    revalidatePath("/super-admin/manager/reports");
  } else {
    revalidatePath("/hr-admin/approvals");
  }

  return { success: true };
}
