"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import sendEmail from "@/lib/mailer";

export async function createManagerReport(formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) throw new Error("Unauthenticated");

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) throw new Error("Manager not found");

  const title = (formData.get("title") as string)?.trim() || "Manager report";
  const description = (formData.get("description") as string)?.trim() || null;
  const reportType = (formData.get("reportType") as string) || "DAILY";
  const reportingPeriodLabel = (formData.get("reportingPeriodLabel") as string) || null;
  const reportingPeriodStart = formData.get("reportingPeriodStart") ? new Date(formData.get("reportingPeriodStart") as string) : null;
  const reportingPeriodEnd = formData.get("reportingPeriodEnd") ? new Date(formData.get("reportingPeriodEnd") as string) : null;
  const departmentName = (formData.get("departmentName") as string) || manager.departmentName || null;
  const teamName = (formData.get("teamName") as string) || null;
  const workCompleted = (formData.get("workCompleted") as string) || null;
  const teamPerformanceSummary = (formData.get("teamPerformanceSummary") as string) || null;
  const tasksAccomplished = (formData.get("tasksAccomplished") as string) || null;
  const ongoingTasks = (formData.get("ongoingTasks") as string) || null;
  const challenges = (formData.get("challenges") as string) || null;
  const solutionsImplemented = (formData.get("solutionsImplemented") as string) || null;
  const upcomingPlans = (formData.get("upcomingPlans") as string) || null;
  const additionalNotes = (formData.get("additionalNotes") as string) || null;

  // Accept multiple files
  const rawMulti = (formData.getAll("reportFiles[]") as File[]) || [];
  const rawSingle = (formData.get("reportFile") as File | null) || null;
  const files: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];

  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await fs.mkdir(uploadDir, { recursive: true });
  const savedPaths: string[] = [];
  for (const f of files) {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const filePath = path.join(uploadDir, filename);
    await fs.writeFile(filePath, Buffer.from(await f.arrayBuffer()));
    savedPaths.push(`/uploads/reports/${filename}`);
  }

  const filePathValue = savedPaths.length === 1 ? savedPaths[0] : JSON.stringify(savedPaths);

  // find an HR recipient
  const hrAdmin = await prisma.user.findFirst({ where: { role: "HR_ADMIN" } });
  const recipientId = hrAdmin?.id || manager.id;

  // determine status (save as draft or submit)
  const action = (formData.get("action") as string) || "save"; // 'save' or 'submit'
  const status = action === "submit" ? "SUBMITTED" : "DRAFT";
  const submissionDate = action === "submit" ? new Date() : null;

  const dataObj = {
    userId: manager.id,
    managerId: recipientId,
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
    status,
    submissionDate: submissionDate || undefined,
  };

  const created = await prisma.reportSubmission.create({ data: dataObj as any });

  // create notification on submit
  if (status === "SUBMITTED") {
    await prisma.notification.create({
      data: {
        userId: recipientId,
        title: "New manager report submitted",
        message: `${manager.name} submitted a ${reportType} report: ${title}`,
        link: "/hr-admin/reports",
      },
    });

    try {
      if (hrAdmin?.email) {
        await sendEmail({
          to: hrAdmin.email,
          subject: `Report submitted by ${manager.name}: ${title}`,
          text: `${manager.name} submitted a ${reportType} report.\n\nTitle: ${title}\nView: ${process.env.APP_URL || "http://localhost:3000"}/hr-admin/reports`,
        });
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("Failed to send report submission email", e);
    }

    // revalidate HR and manager report pages
    revalidatePath("/hr-admin/reports");
    revalidatePath("/manager/reports");
  }

  return { success: true, report: created };
}

export async function updateManagerReport(reportId: string, formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new Error("Unauthenticated");

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) throw new Error("Manager not found");

  const title = (formData.get("title") as string)?.trim() || "Manager report";
  const description = (formData.get("description") as string)?.trim() || null;
  const reportType = (formData.get("reportType") as string) || "DAILY";
  const reportingPeriodLabel = (formData.get("reportingPeriodLabel") as string) || null;
  const reportingPeriodStart = formData.get("reportingPeriodStart") ? new Date(formData.get("reportingPeriodStart") as string) : null;
  const reportingPeriodEnd = formData.get("reportingPeriodEnd") ? new Date(formData.get("reportingPeriodEnd") as string) : null;
  const departmentName = (formData.get("departmentName") as string) || manager.departmentName || null;
  const teamName = (formData.get("teamName") as string) || null;
  const workCompleted = (formData.get("workCompleted") as string) || null;
  const teamPerformanceSummary = (formData.get("teamPerformanceSummary") as string) || null;
  const tasksAccomplished = (formData.get("tasksAccomplished") as string) || null;
  const ongoingTasks = (formData.get("ongoingTasks") as string) || null;
  const challenges = (formData.get("challenges") as string) || null;
  const solutionsImplemented = (formData.get("solutionsImplemented") as string) || null;
  const upcomingPlans = (formData.get("upcomingPlans") as string) || null;
  const additionalNotes = (formData.get("additionalNotes") as string) || null;

  // files: we only append new files if provided
  const rawMulti = (formData.getAll("reportFiles[]") as File[]) || [];
  const rawSingle = (formData.get("reportFile") as File | null) || null;
  const files: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];

  let filePathValue: string | undefined = undefined;
  if (files.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
    await fs.mkdir(uploadDir, { recursive: true });
    const savedPaths: string[] = [];
    for (const f of files) {
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const filePath = path.join(uploadDir, filename);
      await fs.writeFile(filePath, Buffer.from(await f.arrayBuffer()));
      savedPaths.push(`/uploads/reports/${filename}`);
    }
    filePathValue = savedPaths.length === 1 ? savedPaths[0] : JSON.stringify(savedPaths);
  }

  const action = (formData.get("action") as string) || "save";
  const status = action === "submit" ? "SUBMITTED" : "DRAFT";
  const submissionDate = action === "submit" ? new Date() : null;

  const updateData: any = {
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
    status,
    submissionDate: submissionDate || undefined,
  };
  if (filePathValue) updateData.filePath = filePathValue;

  const updated = await prisma.reportSubmission.update({ where: { id: reportId }, data: updateData as any });

  if (status === "SUBMITTED") {
    const hrAdmin = await prisma.user.findFirst({ where: { role: "HR_ADMIN" } });
    const recipientId = hrAdmin?.id || manager.id;
    await prisma.notification.create({
      data: {
        userId: recipientId,
        title: "Manager report submitted",
        message: `${manager.name} submitted a report: ${title}`,
        link: "/hr-admin/reports",
      },
    });

    try {
      if (hrAdmin?.email) {
        await sendEmail({
          to: hrAdmin.email,
          subject: `Report submitted by ${manager.name}: ${title}`,
          text: `${manager.name} submitted a ${reportType} report.\nTitle: ${title}\nView: ${process.env.APP_URL || "http://localhost:3000"}/hr-admin/reports`,
        });
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("Failed to send report submission email", e);
    }

    revalidatePath("/hr-admin/reports");
    revalidatePath("/manager/reports");
  }

  return { success: true, report: updated };
}
