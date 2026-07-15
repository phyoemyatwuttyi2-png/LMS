import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getDashboardRedirectPath } from "@/lib/auth-redirect";

export default async function DashboardRedirectPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) {
    redirect("/login");
  }

  const dashboardRedirect = getDashboardRedirectPath(session);
  if (dashboardRedirect) {
    redirect(dashboardRedirect);
  }

  redirect("/login");
}
