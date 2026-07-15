import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    if (path.startsWith("/super-admin") && !path.startsWith("/super-admin/login")) {
      if (token?.role !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    }

    if (path.startsWith("/hr-admin")) {
      const role = token?.role;
      if (!role || !["HR_ADMIN", "HR_HOD", "SUPER_ADMIN"].includes(role)) {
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
