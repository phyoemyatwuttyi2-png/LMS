import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Self-registration is disabled. Contact your Super Admin to create an account." },
    { status: 403 }
  );
}

export async function GET() {
  return NextResponse.json(
    { error: "Self-registration is disabled. Contact your Super Admin to create an account." },
    { status: 403 }
  );
}
