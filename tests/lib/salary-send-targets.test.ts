import { describe, expect, it } from "vitest";
import { resolveSalaryTargetUsers } from "@/lib/salary-send-targets";

describe("resolveSalaryTargetUsers", () => {
  const users = [
    { id: "u1", employeeId: "E001", role: "EMPLOYEE" },
    { id: "u2", employeeId: "E002", role: "MANAGER" },
    { id: "u3", employeeId: "E003", role: "EMPLOYEE" },
  ];

  it("returns only the selected employee in search mode", () => {
    const result = resolveSalaryTargetUsers(users, {
      sendMode: "SEARCH_EMPLOYEE",
      selectedEmployeeId: "u2",
    });

    expect(result).toEqual([{ id: "u2", employeeId: "E002", role: "MANAGER" }]);
  });

  it("returns all employees with the selected role in role-filter mode", () => {
    const result = resolveSalaryTargetUsers(users, {
      sendMode: "FILTER_BY_ROLE",
      selectedRole: "EMPLOYEE",
    });

    expect(result).toEqual([
      { id: "u1", employeeId: "E001", role: "EMPLOYEE" },
      { id: "u3", employeeId: "E003", role: "EMPLOYEE" },
    ]);
  });

  it("uses explicit target user ids when provided", () => {
    const result = resolveSalaryTargetUsers(users, {
      targetUserIds: ["u1", "u3"],
    });

    expect(result).toEqual([
      { id: "u1", employeeId: "E001", role: "EMPLOYEE" },
      { id: "u3", employeeId: "E003", role: "EMPLOYEE" },
    ]);
  });

  it("returns no users when no target is selected", () => {
    expect(resolveSalaryTargetUsers(users, { sendMode: "SEARCH_EMPLOYEE" })).toEqual([]);
    expect(resolveSalaryTargetUsers(users, { sendMode: "FILTER_BY_ROLE" })).toEqual([]);
  });
});
