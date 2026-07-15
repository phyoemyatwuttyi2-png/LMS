"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { BrandMark } from "@/components/ui/brand-mark";
import { getDashboardRedirectPath } from "@/lib/auth-redirect";

interface LoginCardProps {
  initialEmployeeId?: string;
  initialPassword?: string;
  autoSubmit?: boolean;
}

export function LoginCard({ initialEmployeeId, initialPassword, autoSubmit }: LoginCardProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [employeeId, setEmployeeId] = useState(initialEmployeeId ?? "");
  const [password, setPassword] = useState(initialPassword ?? "");
  const autoSubmittedRef = useRef(false);

  async function signInWithCredentials(employeeIdValue: string, passwordValue: string) {
    setError(null);
    setLoading(true);

    if (!employeeIdValue || !passwordValue) {
      setError("Enter your login credentials.");
      setLoading(false);
      return false;
    }

    const result = await signIn("credentials", {
      redirect: false,
      employeeId: employeeIdValue,
      password: passwordValue,
    });

    if (result?.error) {
      setError("Invalid credentials. Please verify your employee ID or password.");
      setLoading(false);
      return false;
    }

    try {
      const res = await fetch("/api/auth/session");
      const session = await res.json();
      const redirectPath = getDashboardRedirectPath(session);
      router.push(redirectPath ?? "/dashboard");
      return true;
    } catch (err) {
      router.push("/dashboard");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await signInWithCredentials(employeeId.trim(), password);
  }

  useEffect(() => {
    if (!autoSubmit || autoSubmittedRef.current) {
      return;
    }

    if (employeeId && password) {
      autoSubmittedRef.current = true;
      void signInWithCredentials(employeeId.trim(), password);
    }
  }, [autoSubmit, employeeId, password]);

  return (
    <div className="surface-card mx-auto max-w-lg overflow-hidden">
      <div className="bg-gradient-to-r from-sky-50 via-cyan-50 to-emerald-50 px-8 py-8 text-center text-foreground">
        <BrandMark className="justify-center" withText={false} />
        <p className="mt-4 text-sm uppercase tracking-[0.35em] text-muted-foreground">Secure Login</p>
        <h1 className="mt-4 text-3xl font-semibold">Log in to Skylark LMS</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Enter your registered Employee ID and password. Only employees with an existing company ID can sign in.
        </p>
      </div>
      <div className="p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="employeeId" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Employee ID
            </Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="employeeId"
                name="employeeId"
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                placeholder="Enter your employee ID"
                className="pl-10"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
              Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pl-10 bg-muted/20"
                autoComplete="current-password"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <Alert variant="error" title="Log in failed">
              {error}
            </Alert>
          )}

          <button
            type="submit"
            className="w-full rounded-3xl bg-primary px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          <p className="text-muted-foreground">Only approved company accounts can sign in.</p>
        </div>
      </div>
    </div>
  );
}
