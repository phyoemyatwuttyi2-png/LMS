import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";

export default async function HrAdminIndexPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  if (await isHrHeadOfDepartment(session)) {
    redirect("/hr-admin/hod-dashboard");
  }

  redirect("/hr-admin/dashboard");
}
