import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { isHrDepartment } from "@/lib/departmentHelpers";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token as any;
    const path = req.nextUrl.pathname;

    if (path.startsWith("/super-admin") && !path.startsWith("/super-admin/login")) {
      if (token?.role !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }

    if (path.startsWith("/hr-admin")) {
      const tokenEmployeeId = typeof token?.employeeId === "string" ? token.employeeId.trim().toUpperCase() : "";
      const tokenDepartmentName = typeof token?.departmentName === "string" ? token.departmentName.trim() : "";
      const isHrToken =
        token?.role === "HR_ADMIN" ||
        token?.role === "HR_HOD" ||
        (typeof token?.position === "string" && token.position.trim().toLowerCase() === "hr manager") ||
        (tokenEmployeeId.startsWith("MG") && isHrDepartment(tokenDepartmentName));
      if (!isHrToken) {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }

    if (path.startsWith("/manager")) {
      if (token?.role !== "MANAGER") {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }

    if (path.startsWith("/staff")) {
      if (token?.role !== "EMPLOYEE") {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const path = req.nextUrl.pathname;
        if (path.startsWith("/login") || path.startsWith("/register") || path.startsWith("/api/auth") || path.startsWith("/api/register")) return true;
        if (path.startsWith("/super-admin")) return !!token;
        if (path.startsWith("/hr-admin")) return !!token;
        if (path.startsWith("/manager")) return !!token;
        if (path.startsWith("/staff")) return !!token;
        return true;
      },
    },
  }
);

export const config = {
  matcher: ["/super-admin/:path*", "/hr-admin/:path*", "/manager/:path*", "/staff/:path*"],
};
