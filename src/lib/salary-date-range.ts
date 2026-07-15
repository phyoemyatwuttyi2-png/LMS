export type SalaryDateRangeOptions = {
  salaryPeriod?: string | null;
  salaryPeriodStart?: string | null;
  salaryPeriodEnd?: string | null;
  asOfDate?: Date | string | null;
};

export function resolveSalaryDateRange({
  salaryPeriod,
  salaryPeriodStart,
  salaryPeriodEnd,
  asOfDate,
}: SalaryDateRangeOptions) {
  if (salaryPeriod === "Custom" && salaryPeriodStart && salaryPeriodEnd) {
    return {
      startDate: new Date(`${salaryPeriodStart}T00:00:00.000Z`),
      endDate: new Date(`${salaryPeriodEnd}T23:59:59.999Z`),
    };
  }

  const fallbackDate = asOfDate ? new Date(asOfDate) : new Date();
  const year = fallbackDate.getUTCFullYear();
  const month = fallbackDate.getUTCMonth();

  return {
    startDate: new Date(Date.UTC(year, month, 1)),
    endDate: new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999)),
  };
}
