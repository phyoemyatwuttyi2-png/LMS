"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import sendEmail from "@/lib/mailer";

export async function submitManagerReportToHR(_prevState: unknown, formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) throw new Error("Unauthenticated");

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) throw new Error("Manager not found");

  const title = (formData.get("title") as string)?.trim() || "HR report";
  const description = (formData.get("description") as string)?.trim() || null;
  const reportType = (formData.get("reportType") as string)?.trim() || "GENERAL";
  const reportingPeriodLabel = (formData.get("reportingPeriodLabel") as string)?.trim() || reportType;
  const reportingPeriodStart = formData.get("reportingPeriodStart") ? new Date(formData.get("reportingPeriodStart") as string) : null;
  const files = (formData.getAll("reportFiles[]") as File[]) || [];

  // Prefer notifying Super Admins; fall back to HR if none available
  const superAdmins = await prisma.user.findMany({ where: { role: "SUPER_ADMIN", isActive: true } });
  let recipients = superAdmins && superAdmins.length > 0 ? superAdmins : [];
  if (recipients.length === 0) {
    const hrAdmin = await prisma.user.findFirst({ where: { role: "HR_ADMIN" } });
    if (!hrAdmin) throw new Error("Unable to locate any recipient for the report.");
    recipients = [hrAdmin];
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await fs.mkdir(uploadDir, { recursive: true });
  const savedPaths: string[] = [];
  for (const f of files) {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const filePath = path.join(uploadDir, filename);
    await fs.writeFile(filePath, Buffer.from(await f.arrayBuffer()));
    savedPaths.push(`/uploads/reports/${filename}`);
  }

  const publicPath = savedPaths.length === 1 ? savedPaths[0] : savedPaths.length > 0 ? JSON.stringify(savedPaths) : "";

  await prisma.reportSubmission.create({
    data: {
      userId: manager.id,
      managerId: session.user.id,
      title,
      description,
      reportType,
      reportingPeriodLabel: reportingPeriodLabel || undefined,
      reportingPeriodStart: reportingPeriodStart || undefined,
      filePath: publicPath,
      status: "SUBMITTED",
    },
  });

  // Notify each recipient (Super Admins preferred)
  await Promise.all(
    recipients.map((r) =>
      prisma.notification.create({
        data: {
          userId: r.id,
          title: `Report submitted by ${manager.name}`,
          message: `${manager.name} submitted a report (${reportType}).`,
          link: "/super-admin/manager/reports",
        },
      })
    )
  );

  // Send email notifications (best-effort)
  try {
    const emails = recipients.map((r) => r.email).filter(Boolean) as string[];
    if (emails.length > 0) {
      await sendEmail({
        to: emails,
        subject: `Report from ${manager.name}: ${title}`,
        text: `${manager.name} submitted a report (${reportType}).\n\nTitle: ${title}\n${description ? `Description: ${description}\n` : ""}\nView: ${process.env.APP_URL || "http://localhost:3000"}/super-admin/manager/reports`,
      });
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error("Failed to send manager->super-admin report email", e);
  }

  revalidatePath("/manager/submit-to-hr");
  return { success: true };
}
