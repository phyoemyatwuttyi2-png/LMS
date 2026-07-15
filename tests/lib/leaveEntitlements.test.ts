import { describe, it, expect } from "vitest";
import {
  calculateAnnualLeaveEntitlement,
  calculateCasualLeaveEntitlement,
  computeAllocatedDays,
  getApplicableLeaveTypes,
  isMaternityLeavePaid,
  isPermanentEmployee,
  resolveMaternityFlags,
} from "@/lib/leaveEntitlements";

function yearsAgo(years: number, reference = new Date("2026-06-15")) {
  const date = new Date(reference);
  date.setFullYear(date.getFullYear() - years);
  return date;
}

describe("leave policy calculations", () => {
  it("calculates annual leave by years of service", () => {
    expect(calculateAnnualLeaveEntitlement(yearsAgo(0))).toBe(0);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(1))).toBe(10);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(2))).toBe(10);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(3))).toBe(10);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(4))).toBe(11);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(5))).toBe(12);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(6))).toBe(13);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(7))).toBe(14);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(8))).toBe(15);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(9))).toBe(16);
    expect(calculateAnnualLeaveEntitlement(yearsAgo(12))).toBe(16);
  });

  it("sets casual leave to exactly half of annual leave", () => {
    expect(calculateCasualLeaveEntitlement(yearsAgo(1))).toBe(5);
    expect(calculateCasualLeaveEntitlement(yearsAgo(8))).toBe(7.5);
    expect(calculateCasualLeaveEntitlement(yearsAgo(9))).toBe(8);
  });

  it("allocates fixed policy leave types", () => {
    const joinDate = yearsAgo(5);
    expect(computeAllocatedDays("MEDICAL", { joinDate, employmentType: "Permanent" })).toBe(10);
    expect(computeAllocatedDays("UNPAID_MEDICAL", { joinDate, employmentType: "Permanent" })).toBe(30);
    expect(computeAllocatedDays("MARRIAGE", { joinDate, employmentType: "Permanent" })).toBe(3);
    expect(computeAllocatedDays("EXAMINATION", { joinDate, employmentType: "Permanent" })).toBe(5);
    expect(computeAllocatedDays("MATERNITY", { joinDate, employmentType: "Permanent" })).toBe(56);
    expect(computeAllocatedDays("SOCIAL_BEREAVEMENT", { joinDate, employmentType: "Permanent" })).toBe(3);
  });

  it("excludes annual and casual leave for non-permanent employees and restricts interns/probation to unpaid medical", () => {
    expect(isPermanentEmployee("Permanent")).toBe(true);
    expect(getApplicableLeaveTypes("Permanent")).toContain("ANNUAL");
    expect(getApplicableLeaveTypes("Contract")).not.toContain("ANNUAL");
    expect(getApplicableLeaveTypes("Intern")).toEqual(["UNPAID_MEDICAL"]);
    expect(computeAllocatedDays("ANNUAL", { joinDate: yearsAgo(5), employmentType: "Intern" })).toBe(0);
    expect(computeAllocatedDays("CASUAL", { joinDate: yearsAgo(5), employmentType: "Contract" })).toBe(0);
    expect(computeAllocatedDays("MEDICAL", { joinDate: yearsAgo(5), employmentType: "Contract" })).toBe(10);
    expect(computeAllocatedDays("UNPAID_MEDICAL", { joinDate: yearsAgo(5), employmentType: "Intern" })).toBe(30);
  });

  it("flags maternity as unpaid after the first two childbirths", () => {
    expect(isMaternityLeavePaid(0)).toBe(true);
    expect(isMaternityLeavePaid(1)).toBe(true);
    expect(isMaternityLeavePaid(2)).toBe(false);
    expect(resolveMaternityFlags(0)).toEqual({ childbirthNumber: 1, isUnpaid: false });
    expect(resolveMaternityFlags(1)).toEqual({ childbirthNumber: 2, isUnpaid: false });
    expect(resolveMaternityFlags(2)).toEqual({ childbirthNumber: 3, isUnpaid: true });
  });
});
