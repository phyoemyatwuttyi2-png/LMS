import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import dynamic from "next/dynamic";
import { prisma } from "@/lib/prisma";

const ResignationFormClient = dynamic(() => import("@/components/staff/ResignationForm"), { ssr: false });

export default async function ResignRequestPage({ searchParams }: { searchParams?: { employeeId?: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) return null;

  let team: { id: string; name: string }[] | null = null;
  if (session.user.role === 'MANAGER') {
    team = await prisma.user.findMany({ where: { department: { headId: session.user.id } }, select: { id: true, name: true } });
  }

  const initialEmployeeId = searchParams?.employeeId ?? null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Resign Request</h2>
      <div className="max-w-3xl">
        {/* @ts-ignore */}
        <ResignationFormClient initialUserId={initialEmployeeId} userOptions={team} />
      </div>
    </div>
  );
}
