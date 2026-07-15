import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { LoginCard } from "@/components/auth/login-card";
import { getDashboardRedirectPath } from "@/lib/auth-redirect";

export const metadata = {
  title: "Login | Skylark LMS",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { employeeId?: string; password?: string };
}) {
  const session = (await getServerSession(authOptions as any)) as any;
  const dashboardRedirect = getDashboardRedirectPath(session);
  if (dashboardRedirect) {
    redirect(dashboardRedirect);
  }

  const initialEmployeeId = typeof searchParams.employeeId === "string" ? searchParams.employeeId : undefined;
  const initialPassword = typeof searchParams.password === "string" ? searchParams.password : undefined;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.18),_transparent_22%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.14),_transparent_35%)]" />
      <div className="relative z-10 w-full max-w-2xl">
        <LoginCard
          initialEmployeeId={initialEmployeeId}
          initialPassword={initialPassword}
          autoSubmit={Boolean(initialEmployeeId && initialPassword)}
        />
      </div>
    </div>
  );
}
