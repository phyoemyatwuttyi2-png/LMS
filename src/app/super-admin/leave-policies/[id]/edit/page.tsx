import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import EditLeavePolicyPage from "@/components/super-admin/EditLeavePolicyPage";

export default async function Page({ params }: { params: { id: string } }) {
  await requireSuperAdmin();
  const id = params.id;
  const policy = await prisma.leavePolicy.findUnique({ where: { id }, include: { leaveTypes: true } });
  if (!policy) {
    return <div className="p-6">Policy not found</div>;
  }

  // Serialize dates if needed
  const serialized = JSON.parse(JSON.stringify(policy));

  return <EditLeavePolicyPage policy={serialized} />;
}
