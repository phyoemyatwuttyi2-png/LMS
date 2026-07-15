import { NextResponse } from "next/server";
import { removeFromBlacklist } from "@/app/actions/hr-admin/blacklist";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId } = body;
    await removeFromBlacklist(userId);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? String(err) }, { status: 500 });
  }
}
