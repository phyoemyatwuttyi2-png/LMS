"use client";

import React, { useMemo, useRef, useState } from "react";
import SalaryActions from "./salary-actions";
import SalaryCalculator from "./salary-calculator";
import { useEffect } from "react";

const ROLE_FILTERS = [
  { value: "ALL", label: "All roles" },
  { value: "EMPLOYEE", label: "Employee" },
  { value: "MANAGER", label: "Manager" },
  { value: "HR_ADMIN", label: "HR Admin" },
  { value: "HR_HOD", label: "HR Head" },
];

export default function SalaryPanel({ employees }: { employees: any[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [startDate, setStartDate] = useState<string>(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0,10));
  const [endDate, setEndDate] = useState<string>(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0,10));
  const [previewOverride, setPreviewOverride] = useState<{ count: number; totalAmount: number; samples: Array<any>; overrides?: Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }> } | null>(null);
  const [totalLateFund, setTotalLateFund] = useState<number>(0);
  const [totalOverdueDeduction, setTotalOverdueDeduction] = useState<number>(0);
  const salaryDetailsRef = useRef<HTMLDivElement | null>(null);

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return employees.filter((employee) => {
      const matchesRole = roleFilter === "ALL" || employee.role === roleFilter;
      const matchesSearch =
        !query ||
        [employee.name, employee.employeeId, employee.role]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      return matchesRole && matchesSearch;
    });
  }, [employees, roleFilter, searchQuery]);

  const handleTotalChange = (
    total: number,
    samples: Array<any>,
    overrides?: Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }>,
    overdueTotal?: number,
  ) => {
    // Use startTransition so this expensive update doesn't block navigation or urgent UI
    React.startTransition(() => {
      setPreviewOverride({ count: samples.length, totalAmount: total, samples, overrides });
      setTotalOverdueDeduction(overdueTotal ?? 0);
    });
  };

  useEffect(() => {
    let mounted = true;
    async function loadTotalLateFund() {
      if (!startDate || !endDate) return setTotalLateFund(0);
      const employeeIds = filteredEmployees.map((e) => e.employeeId).filter(Boolean) as string[];
      const employeeNames = filteredEmployees.map((e) => String(e.name ?? "").trim()).filter(Boolean) as string[];
      const userIds = filteredEmployees.map((e) => e.id).filter(Boolean) as string[];
      if (!employeeIds.length && !userIds.length && !employeeNames.length) return setTotalLateFund(0);
      try {
        const res = await fetch('/api/hr-admin/salary/late-fund', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ employeeIds, employeeNames, userIds, startDate, endDate }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) return;
        const map: Record<string, number> = json.data?.map ?? json.data ?? {};
        const totalsByUser: Record<string, number> | undefined = json.data?.totalsByUser;
        const totalSum: number | undefined = json.data?.totalSum;
        const totalSumByUser: number | undefined = json.data?.totalSumByUser;
        let sum = 0;
        if (typeof totalSumByUser === 'number') {
          sum = totalSumByUser;
        } else if (typeof totalSum === 'number') {
          sum = totalSum;
        } else if (typeof json.data?.arrivalSum === 'number' || typeof json.data?.departureSum === 'number') {
          // Prefer explicit arrival/departure grand totals from the API when present.
          const a = Number(json.data?.arrivalSum ?? 0);
          const d = Number(json.data?.departureSum ?? 0);
          sum = a + d;
        } else if (totalsByUser) {
          sum = Object.values(totalsByUser).reduce((s, v) => s + Number(v ?? 0), 0);
        } else {
          for (const k of Object.keys(map)) sum += Number(map[k] ?? 0);
        }
        if (!mounted) return;
        setTotalLateFund(sum);
      } catch (err) {
        // ignore
      }
    }
    loadTotalLateFund();
    return () => { mounted = false; };
  }, [filteredEmployees, startDate, endDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Salary Calculation</h1>
          <p className="text-sm text-slate-500">Calculate and save salary records for employees.</p>
        </div>
        <SalaryActions
          previewOverride={previewOverride ?? undefined}
          employees={filteredEmployees}
          startDate={startDate}
          endDate={endDate}
          setStartDate={setStartDate}
          setEndDate={setEndDate}
          printTargetRef={salaryDetailsRef}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-end">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm text-slate-500">Search employees</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Name, staff ID, or role"
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400"
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-500">Filter by role</span>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400"
            >
              {ROLE_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-xs text-slate-500">Start Date</div>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 rounded border px-2 py-1" />
            </div>
            <div>
              <div className="text-xs text-slate-500">End Date</div>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 rounded border px-2 py-1" />
            </div>
            <div className="ml-2">Showing {filteredEmployees.length} of {employees.length} employees</div>
            <div className="ml-4 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              <div className="text-xs text-slate-500">Total LATE FINE</div>
              <div className="font-semibold text-slate-900">{totalLateFund.toLocaleString()}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              <div className="text-xs text-slate-500">Total Overdue Deduction </div>
              <div className="font-semibold text-rose-600">{totalOverdueDeduction.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>

      <div ref={salaryDetailsRef}>
        <SalaryCalculator employees={filteredEmployees} onTotalChange={handleTotalChange} startDate={startDate} endDate={endDate} />
      </div>
    </div>
  );
}
