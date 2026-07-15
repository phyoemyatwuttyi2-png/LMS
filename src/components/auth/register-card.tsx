"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { BrandMark } from "@/components/ui/brand-mark";
import { HelperText } from "@/components/ui/helper-text";
import { validateMap } from '@/lib/validation';

export function RegisterCard() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    setFieldErrors({});

    const form = e.currentTarget;
    const employeeId = (form.elements.namedItem("employeeId") as HTMLInputElement).value.trim();
    const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
    const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim();
    const phone = (form.elements.namedItem("phone") as HTMLInputElement).value.trim();
    const address = (form.elements.namedItem("address") as HTMLInputElement).value.trim();
    const departmentName = (form.elements.namedItem("departmentName") as HTMLInputElement).value.trim();
    const position = (form.elements.namedItem("position") as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;

    const validation = {
      employeeId: { value: employeeId, validators: ['required' as const] },
      name: { value: name, validators: ['required' as const] },
      email: { value: email, validators: ['required' as const, 'email' as const] },
      phone: { value: phone, validators: ['myanmarPhone' as const] },
      address: { value: address, validators: ['required' as const] },
      departmentName: { value: departmentName, validators: ['required' as const] },
      position: { value: position, validators: ['required' as const] },
      password: { value: password, validators: ['required' as const, 'password' as const] },
    };
    const errs = validateMap(validation as any);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields.');
      setLoading(false);
      return;
    }

    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId, name, email, phone, address, departmentName, position, password }),
    });

    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Unable to register user.");
      setLoading(false);
      return;
    }

    setSuccess("Registration successful. Redirecting to your dashboard...");

    const result = await signIn("credentials", {
      redirect: false,
      employeeId,
      password,
    });

    setLoading(false);
    if (result?.error) {
      setError("Registered successfully, but sign in failed. Please log in manually.");
      return;
    }

    router.push("/dashboard");
  }

  const departmentOptions = [
    "Project Department",
    "Business Department",
    "Human Resources",
  ];

  const positionOptions = [
    "Software Engineer",
    "Sales Representative",
    "Project Coordinator",
    "Business Analyst",
    "HR Administrator",
    "Manager",
    "Super Admin",
  ];

  return (
    <div className="surface-card overflow-hidden">
      <div className="bg-gradient-to-r from-sky-50 via-emerald-50 to-cyan-50 px-8 py-8 text-foreground">
        <BrandMark className="justify-center" withText={false} />
        <p className="mt-4 text-sm uppercase tracking-[0.35em] text-muted-foreground">New Employee Registration</p>
        <h1 className="mt-3 text-3xl font-semibold">Create your Skylark profile</h1>
      </div>
      <div className="p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="employeeId" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Employee ID
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="employeeId" name="employeeId" placeholder="e.g. EMP-1001" className="pl-10" />
              </div>
                <HelperText className="text-xs">Your Employee ID must already exist in the company employee database.</HelperText>
                {fieldErrors.employeeId && <p className="text-xs text-destructive">{fieldErrors.employeeId}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Full name
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="name" name="name" placeholder="Jane Doe" className="pl-10" />
              </div>
              {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" name="email" type="email" placeholder="jane@company.com" className="pl-10" />
              </div>
              {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Phone number
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="phone" name="phone" type="tel" placeholder="e.g. +123456789" className="pl-10" />
              </div>
              {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="address" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Address
              </Label>
              <Input id="address" name="address" placeholder="Office or home address" />
              {fieldErrors.address && <p className="text-xs text-destructive">{fieldErrors.address}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="departmentName" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Department
              </Label>
              <Select id="departmentName" name="departmentName">
                <option value="">Select department</option>
                {departmentOptions.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </Select>
              {fieldErrors.departmentName && <p className="text-xs text-destructive">{fieldErrors.departmentName}</p>}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="position" className="text-xs uppercase tracking-[0.35em] text-muted-foreground">
                Position
              </Label>
              <Select id="position" name="position">
                <option value="">Select position</option>
                {positionOptions.map((position) => (
                  <option key={position} value={position}>
                    {position}
                  </option>
                ))}
              </Select>
              {fieldErrors.position && <p className="text-xs text-destructive">{fieldErrors.position}</p>}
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
                  placeholder="Create a password"
                  className="pl-10 pr-10"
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
              {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
            </div>
          </div>

          {error && (
            <Alert variant="error" title="Registration failed">
              {error}
            </Alert>
          )}
          {success && (
            <Alert variant="success" title="Registered">
              {success}
            </Alert>
          )}

          <Button type="submit" className="w-full text-base font-medium" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-4 text-sm text-muted-foreground">
          Once registered, you will be signed in and taken to the dashboard matching your assigned role.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-primary hover:text-primary/90">
            Sign in with your Employee ID
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
