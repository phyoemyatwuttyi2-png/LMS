import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await requireHrAdmin();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const pageSize = Math.max(1, Math.min(50, Number(url.searchParams.get("pageSize") ?? "10")));

    const [total, imports] = await Promise.all([
      prisma.fingerprintAttendanceImport.count(),
      prisma.fingerprintAttendanceImport.findMany({
        orderBy: { uploadedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { uploader: { select: { name: true } } },
      }),
    ]);

    const data = imports.map((item) => ({
      id: item.id,
      filename: item.filename,
      uploadedAt: item.uploadedAt,
      rowCount: item.rowCount,
      successCount: item.successCount,
      duplicateCount: item.duplicateCount,
      errorCount: item.errorCount,
      uploaderName: item.uploader?.name ?? "Unknown",
      // compute late fund total for this import (sum of monetary deductions + half-day penalties)
      lateFundTotal: 0,
    }));

    // compute late fund totals per import id
    await Promise.all(data.map(async (d) => {
      try {
        const sumRes = await prisma.fingerprintAttendanceRecord.aggregate({
          _sum: { deductionAmount: true },
          where: { importId: d.id },
        });
        d.lateFundTotal = Number(sumRes._sum.deductionAmount ?? 0);
      } catch (e) {
        d.lateFundTotal = 0;
      }
    }));

    return NextResponse.json({ ok: true, data, total });
  } catch (err: any) {
    console.error("[hr-admin/attendance/fingerprint/history]", err);
    return NextResponse.json({ error: err?.message || "Failed to load import history" }, { status: 500 });
  }
}
