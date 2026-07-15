import dynamic from "next/dynamic";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";

const ChangePasswordClient = dynamic(() => import("@/components/staff/change-password-client").then(m => m.ChangePasswordClient), { ssr: false });

export const metadata = { title: "Change Password" };

export default async function ChangePasswordPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) return null;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;

  return (
    <div className="max-w-2xl mx-auto py-8">
      <PageHeader title="Change Password" description="Set a private password for your account." />
      <div className="mt-6 bg-white shadow rounded p-6">
        {/* @ts-ignore */}
        <ChangePasswordClient mustChangePassword={user.mustChangePassword} />
      </div>
    </div>
  );
}
