"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Shield, User, Mail, Phone, Lock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { BrandMark } from "@/components/ui/brand-mark";

export function SuperAdminLoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const form = e.currentTarget;
    const username = (form.elements.namedItem("username") as HTMLInputElement).value.trim();
    const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
    const phone = (form.elements.namedItem("phone") as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;

    const identifier = username || email || phone;
    if (!identifier) {
      setError("Enter your username, email, or phone number.");
      setLoading(false);
      return;
    }

    const result = await signIn("super-admin", {
      redirect: false,
      identifier,
      password,
    });

    setLoading(false);
    if (result?.error) {
      setError("Invalid credentials or insufficient permissions.");
      return;
    }

    router.push("/super-admin/dashboard");
    router.refresh();
  }

  return (
    <div className="glass-card w-full max-w-[440px] overflow-hidden">
      <div className="px-8 py-6 bg-card border-b border-border text-card-foreground text-center">
        <div className="mx-auto mb-2 flex items-center justify-center">
          <BrandMark withText={false} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Super Admin Portal</h1>
        <p className="mt-2 text-sm text-muted-foreground">Skylark Leave Management System</p>
      </div>

      <div className="p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="username" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Username
            </Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="username"
                name="username"
                placeholder="superadmin"
                autoComplete="username"
                className="h-11 pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="admin@skylark.com"
                autoComplete="email"
                className="h-11 pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Phone number
            </Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="phone"
                name="phone"
                type="tel"
                placeholder="+94 77 123 4567"
                autoComplete="tel"
                className="h-11 pl-10"
              />
            </div>
          </div>

          <p className="rounded-2xl border border-border bg-muted p-3 text-sm text-muted-foreground">
            Log in with any one of: username, email, or phone number.
          </p>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                placeholder="Enter your password"
                autoComplete="current-password"
                className="h-11 pl-10 pr-10 rounded-3xl border border-slate-200 bg-slate-50 text-slate-900 shadow-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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

          <Button
            type="submit"
            className="h-11 w-full rounded-3xl bg-slate-900 text-base font-medium text-white shadow-lg shadow-slate-900/10 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
            disabled={loading}
          >
            {loading ? "Authenticating..." : "Log In securely"}
          </Button>
        </form>
      </div>
    </div>
  );
}
