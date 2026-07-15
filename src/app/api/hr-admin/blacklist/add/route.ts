import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { addToBlacklist } from "@/app/actions/hr-admin/blacklist";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let userId: string | null = null;
    let reason: string | undefined;
    let attachmentPath: string | undefined;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      userId = body.userId;
      reason = body.reason;
    } else {
      const form = await req.formData();
      userId = form.get("userId") as string | null;
      reason = form.get("reason") as string | null ?? undefined;

      const file = form.get("attachment") as unknown as File | null;
      if (file && typeof (file as any)?.arrayBuffer === "function" && (file as any).size > 0) {
        const buffer = Buffer.from(await (file as any).arrayBuffer());
        const uploadsDir = path.join(process.cwd(), "public", "uploads", "blacklist");
        await fs.mkdir(uploadsDir, { recursive: true });
        const safeName = `${Date.now()}-${(file as any).name || "attachment"}`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        const filePath = path.join(uploadsDir, safeName);
        await fs.writeFile(filePath, buffer);
        attachmentPath = `/uploads/blacklist/${safeName}`;
      }
    }

    await addToBlacklist(userId as string, reason, attachmentPath);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? String(err) }, { status: 500 });
  }
}
