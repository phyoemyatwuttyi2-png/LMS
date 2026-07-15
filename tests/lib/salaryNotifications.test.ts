import { describe, expect, it } from "vitest";
import { collectSalaryNotificationRecipients } from "@/lib/salaryNotifications";

describe("collectSalaryNotificationRecipients", () => {
  it("includes the employee, their manager, and super admins without duplicates", () => {
    const recipients = collectSalaryNotificationRecipients(
      { id: "emp1", name: "Alice", email: "alice@example.com", role: "EMPLOYEE" },
      { id: "mgr1", name: "Mina", email: "mina@example.com", role: "MANAGER" },
      [{ id: "sa1", name: "Super Admin", email: "sa@example.com", role: "SUPER_ADMIN" }],
    );

    expect(recipients).toEqual([
      { id: "emp1", name: "Alice", email: "alice@example.com", role: "EMPLOYEE", kind: "employee" },
      { id: "mgr1", name: "Mina", email: "mina@example.com", role: "MANAGER", kind: "manager" },
      { id: "sa1", name: "Super Admin", email: "sa@example.com", role: "SUPER_ADMIN", kind: "super_admin" },
    ]);
  });

  it("skips duplicate manager ids that match the employee", () => {
    const recipients = collectSalaryNotificationRecipients(
      { id: "emp1", name: "Alice", email: "alice@example.com", role: "EMPLOYEE" },
      { id: "emp1", name: "Alice", email: "alice@example.com", role: "EMPLOYEE" },
      [],
    );

    expect(recipients).toEqual([
      { id: "emp1", name: "Alice", email: "alice@example.com", role: "EMPLOYEE", kind: "employee" },
    ]);
  });
});
