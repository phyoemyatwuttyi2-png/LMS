import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { validateCredentials } from "@/lib/auth";
import { hash } from "bcryptjs";
import type { UserRole } from "@/lib/enums";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        employeeId: { label: "Employee ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.employeeId || !credentials?.password) return null;
        if (process.env.NODE_ENV !== 'production') {
          try {
            // eslint-disable-next-line no-console
            console.info('[auth] credentials authorize called for employeeId=', credentials.employeeId);
          } catch {}
        }
        const user = await validateCredentials(credentials.employeeId, credentials.password);
        if (!user) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          username: user.username,
          role: user.role as UserRole,
          position: user.position ?? null,
          employeeId: user.employeeId,
          departmentName: user.departmentName ?? null,
        };
      },
    }),
    CredentialsProvider({
      id: "super-admin",
      name: "Super Admin",
      credentials: {
        identifier: { label: "Identifier", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.identifier || !credentials?.password) return null;
        if (process.env.NODE_ENV !== 'production') {
          try {
            // eslint-disable-next-line no-console
            console.info('[auth] super-admin authorize called for identifier=', credentials.identifier);
          } catch {}
        }

        const staticId = process.env.SUPER_ADMIN_ID || "SA-0001";
        const staticUsername = process.env.SUPER_ADMIN_USERNAME || "superadmin";
        const staticEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@skylark.com";
        const staticPhone = process.env.SUPER_ADMIN_PHONE || "+94771234567";
        const staticPassword = process.env.SUPER_ADMIN_PASSWORD || "Admin@123";

        const inputId = credentials.identifier.trim();
        const inputPassword = credentials.password;

        const isMatch =
          (inputId.toUpperCase() === staticId.toUpperCase() ||
           inputId.toLowerCase() === staticUsername.toLowerCase() ||
           inputId.toLowerCase() === staticEmail.toLowerCase() ||
           inputId === staticPhone) &&
          inputPassword === staticPassword;

        if (!isMatch) return null;

        const { prisma } = await import("@/lib/prisma");
        let dbUser = await prisma.user.findUnique({
          where: { employeeId: staticId },
        });
        // If the Super Admin user does not exist, create it with static credentials
        if (!dbUser) {
          const passwordHash = await hash(staticPassword, 12);
          dbUser = await prisma.user.create({
            data: {
              employeeId: staticId,
              email: staticEmail,
              name: "Super Administrator",
              username: staticUsername,
              passwordHash,
              role: "SUPER_ADMIN" as UserRole,
            },
          });
        }

        return {
          id: dbUser.id,
          email: staticEmail,
          name: dbUser.name,
          username: staticUsername,
          role: "SUPER_ADMIN" as UserRole,
          position: dbUser.position ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const authToken = token as any;
        authToken.id = user.id;
        authToken.username = user.username;
        authToken.role = user.role;
        authToken.position = (user as any).position ?? null;
        authToken.employeeId = (user as any).employeeId ?? null;
        authToken.departmentName = (user as any).departmentName ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const authUser = session.user as any;
        // Attach token fields
        authUser.id = token.id as any;
        authUser.username = token.username as any;
        authUser.role = token.role as any;
        authUser.position = token.position as any;
        authUser.employeeId = token.employeeId as any;
        authUser.departmentName = token.departmentName as any;

        // Guard: ensure user is still active in database; if not, clear session.user to prevent access
        try {
          const { prisma } = await import("@/lib/prisma");
          const dbUser = await prisma.user.findUnique({ where: { id: token.id as string } });
          const employeeRecord = dbUser ? await prisma.employeeRecord.findUnique({ where: { employeeId: dbUser.employeeId } }) : null;
          if (!dbUser || !dbUser.isActive || (employeeRecord && !employeeRecord.isActive)) {
            session.user = undefined as any;
          }
        } catch (e) {
          // If DB check fails for any reason, be conservative and clear the session to avoid accidental access
          session.user = undefined as any;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
};
