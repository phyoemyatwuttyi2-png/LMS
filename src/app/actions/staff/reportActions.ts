"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { getDepartmentHeadIdForUser } from "@/lib/departmentHelpers";
import sendEmail from "@/lib/mailer";

export async function submitStaffReport(
  _prevState: unknown,
  formData: FormData
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user?.id) return { success: false, error: "Unauthenticated" };

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { department: { include: { head: true } } },
    });
    if (!user) return { success: false, error: "User not found" };

    const title = (formData.get("title") as string)?.trim() || "Team report";
    const description = (formData.get("description") as string)?.trim() || null;
    const workSummary = (formData.get("workSummary") as string)?.trim() || null;
    const tasksCompleted = (formData.get("tasksCompleted") as string)?.trim() || null;
    const pendingTasks = (formData.get("pendingTasks") as string)?.trim() || null;
    const challenges = (formData.get("challenges") as string)?.trim() || null;
    const achievements = (formData.get("achievements") as string)?.trim() || null;
    const nextPlan = (formData.get("nextPlan") as string)?.trim() || null;
    const reportingPeriodLabel = (formData.get("reportingPeriodLabel") as string)?.trim() || null;
    const reportingPeriodStart = formData.get("reportingPeriodStart") ? new Date(formData.get("reportingPeriodStart") as string) : null;
    const reportingPeriodEnd = formData.get("reportingPeriodEnd") ? new Date(formData.get("reportingPeriodEnd") as string) : null;
    const taskId = (formData.get("taskId") as string) || null;
    const progressDescription = (formData.get("progressDescription") as string)?.trim() || null;
    const rawProgressPercentage = (formData.get("progressPercentage") as string | null)?.trim();
    const parsedProgressPercentage =
      rawProgressPercentage && rawProgressPercentage !== ""
        ? parseInt(rawProgressPercentage, 10)
        : null;
    const progressPercentage =
      parsedProgressPercentage !== null && !Number.isNaN(parsedProgressPercentage)
        ? parsedProgressPercentage
        : null;
    if (progressPercentage !== null && (progressPercentage < 0 || progressPercentage > 100)) {
      return { success: false, error: "Progress percentage must be between 0 and 100." };
    }
    const reportType = (formData.get("reportType") as string)?.trim() || "DAILY";
    const rawMulti = (formData.getAll("reportFiles[]") as File[]) || [];
    const rawSingle = (formData.get("reportFile") as File | null) || null;
    const files: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];
    if (files.length === 0) return { success: false, error: "Please attach a report file." };

    const recipientIdFromDepartment = user.department?.head?.id ?? null;
    const recipientId =
      recipientIdFromDepartment ||
      (await getDepartmentHeadIdForUser({
        userId: user.id,
        departmentId: user.departmentId,
        departmentName: user.departmentName ?? user.department?.name,
      })) ||
      null;

    if (!recipientId) {
      return {
        success: false,
        error: "Unable to locate your Department Manager. Please contact HR.",
      };
    }

    const recipient = await prisma.user.findUnique({ where: { id: recipientId } });
    if (!recipient) {
      return {
        success: false,
        error: "Unable to locate a report recipient. Please contact HR.",
      };
    }

    if (recipient.id === user.id) {
      return {
        success: false,
        error: "Unable to route this report. Please contact HR.",
      };
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
    await fs.mkdir(uploadDir, { recursive: true });
    const saved: string[] = [];
    for (const f of files) {
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      await fs.writeFile(path.join(uploadDir, filename), Buffer.from(await f.arrayBuffer()));
      saved.push(`/uploads/reports/${filename}`);
    }
    const publicPath = saved.length === 1 ? saved[0] : JSON.stringify(saved);

    await prisma.$transaction(async (tx) => {
      await tx.reportSubmission.create({
        data: {
          userId: user.id,
          managerId: recipient.id,
          title,
          description,
          reportType,
          reportingPeriodStart: reportingPeriodStart || undefined,
          reportingPeriodEnd: reportingPeriodEnd || undefined,
          reportingPeriodLabel: reportingPeriodLabel || undefined,
          departmentName: user.departmentName || user.department?.name || undefined,
          workCompleted: workSummary || undefined,
          tasksAccomplished: tasksCompleted || undefined,
          ongoingTasks: pendingTasks || undefined,
          challenges: challenges || undefined,
          solutionsImplemented: achievements || undefined,
          upcomingPlans: nextPlan || undefined,
          filePath: publicPath,
          status: "SUBMITTED",
          taskId: taskId ?? undefined,
          progressPercentage: progressPercentage ?? undefined,
          submissionDate: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          userId: recipient.id,
          title: "New report submitted",
          message: `${user.name} submitted a report for your review.`,
          link: "/manager/approvals",
        },
      });
    });

    if (taskId) {
      try {
        const task = await prisma.task.findUnique({ where: { id: taskId } });
        if (task) {
          let newStatus = task.status;
          if (progressPercentage != null) {
            if (progressPercentage >= 100) newStatus = "COMPLETED";
            else newStatus = "IN_PROGRESS";
          }
          await prisma.task.update({ where: { id: taskId }, data: { status: newStatus } });
          await prisma.taskHistory.create({
            data: {
              taskId,
              action: "REPORT_SUBMITTED",
              details: progressDescription ?? `Progress update: ${progressPercentage ?? "n/a"}%`,
              actorId: user.id,
            },
          });
        }
      } catch (e) {
        console.error("Failed to update linked task:", e);
      }
    }

    try {
      if (recipient.email) {
        await sendEmail({
          to: recipient.email,
          subject: `Report submitted: ${title}`,
          text: `${user.name} submitted a report (${reportType}).\n\nTitle: ${title}\n${description ? `Description: ${description}\n` : ""}\nView: ${process.env.APP_URL || "http://localhost:3000"}/manager/approvals`,
        });
      }
    } catch (e) {
      console.error("Failed to send report notification email", e);
    }

    revalidatePath("/staff/reports");
    try {
      revalidatePath(`/manager/approvals`);
      revalidatePath(`/manager/notifications`);
    } catch {}
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Submission failed." };
  }
}
