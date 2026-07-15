import { describe, expect, it } from "vitest";
import { getDashboardRedirectPath } from "@/lib/auth-redirect";

describe("getDashboardRedirectPath", () => {
  it("returns the staff dashboard for employees", () => {
    expect(getDashboardRedirectPath({ user: { role: "EMPLOYEE" } })).toBe("/staff/dashboard");
  });

  it("returns the manager dashboard for managers", () => {
    expect(getDashboardRedirectPath({ user: { role: "MANAGER" } })).toBe("/manager/dashboard");
  });

  it("returns the HR HOD dashboard for HR_HOD users", () => {
    expect(getDashboardRedirectPath({ user: { role: "HR_HOD" } })).toBe("/hr-admin/hod-dashboard");
  });

  it("returns the hr dashboard for hr managers even when role is not set", () => {
    expect(getDashboardRedirectPath({ user: { position: "HR Manager" } })).toBe("/hr-admin/dashboard");
  });

  it("returns undefined for unauthenticated users when no dashboard route is available", () => {
    expect(getDashboardRedirectPath(null)).toBeUndefined();
  });
});
