import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import dynamic from "next/dynamic";

const BlacklistManager = dynamic(() => import("@/components/hr-admin/blacklist-manager"), { ssr: false });

export const metadata = {
  title: "Blacklist | Skylark LMS",
};

export default async function HrAdminBlacklistPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  // Defensive: prisma may not have blacklist model if client generation failed.
  const p: any = prisma as any;
  let entries = [] as any[];
  try {
    if (p.blacklist && typeof p.blacklist.findMany === "function") {
      entries = await p.blacklist.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } });
    }
  } catch (err) {
    entries = [];
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Blacklist" description="View and manage blacklisted employees." />

      {/* @ts-ignore server to client prop */}
      <BlacklistManager
        initialEntries={entries.map((e: any) => ({
          id: e.id,
          userId: e.userId,
          reason: e.reason,
          attachmentPath: e.attachmentPath ?? null,
          createdAt: e.createdAt.toISOString(),
          user: e.user
            ? {
                id: e.user.id,
                name: e.user.name,
                employeeId: e.user.employeeId,
                email: e.user.email,
                departmentName: e.user.departmentName,
                position: e.user.position,
                status: e.user.status,
              }
            : null,
        }))}
      />
    </div>
  );
}
