"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import { RefreshCw, Save, CheckCircle } from "lucide-react";
import computeOfficeTimeDeduction from "@/lib/officeTime";
import { openPrintableTable } from "@/lib/print";

const COLUMNS = [
  "Emp No.",
  "AC-No.",
  "No.",
  "Name",
  "Auto-Assign",
  "Date",
  "Timetable",
  "On",
  "Off",
  "Clock In",
  "Clock Out",
  "Normal",
  "Real time",
  "Late",
  "Early",
  "Absent",
  "OT Time",
  "Work Time",
  "Exception",
  "Must C/In",
  "Must C/Out",
  "Department",
  "NDays",
  "WeekEnd",
  "Holiday",
  "ATT_Time",
];

function makeEmptyRow(idSeed: number, cols?: string[]) {
  const keys = Array.isArray(cols) && cols.length ? cols : COLUMNS;
  const row: any = { id: `r_${Date.now()}_${idSeed}` };
  for (const c of keys) row[c] = "";
  return row;
}

export default function AttendanceManagerPage() {
  const [sheet, setSheet] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayColumns, setDisplayColumns] = useState<string[]>(COLUMNS.slice());
  const [summaryMonth, setSummaryMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [monthlySummary, setMonthlySummary] = useState<any | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [staffIdSearch, setStaffIdSearch] = useState("");
  const [staffIdFilter, setStaffIdFilter] = useState("");
  const [selectedFingerprintFile, setSelectedFingerprintFile] = useState<File | null>(null);
  const [fingerprintRecords, setFingerprintRecords] = useState<any[]>([]);
  const [fingerprintHistory, setFingerprintHistory] = useState<any[]>([]);
  const [fingerprintSearch, setFingerprintSearch] = useState("");
  const [fingerprintStartDate, setFingerprintStartDate] = useState("");
  const [fingerprintEndDate, setFingerprintEndDate] = useState("");
  const [fingerprintMessage, setFingerprintMessage] = useState<string | null>(null);
  const [fingerprintError, setFingerprintError] = useState<string | null>(null);
  const [importingFingerprint, setImportingFingerprint] = useState(false);
  const [fingerprintPage, setFingerprintPage] = useState(1);
  const [fingerprintPageSize] = useState(20);
  const [fingerprintTotal, setFingerprintTotal] = useState<number | null>(null);
  const [fingerprintDeductionTotals, setFingerprintDeductionTotals] = useState<any[]>([]);
  const [fingerprintDeductionGrandTotal, setFingerprintDeductionGrandTotal] = useState<number>(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize] = useState(10);
  const saveTimer = useRef<number | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const deductionTableRef = useRef<HTMLTableElement | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const columnMinWidth = 100;
  const tableMinWidth = Math.max(1200, displayColumns.length * columnMinWidth + 220);

  const loadMonthlySummary = async (month: string) => {
    setSummaryLoading(true);
    try {
      const res = await fetch(`/api/attendance/monthly?month=${encodeURIComponent(month)}`);
      const json = await res.json();
      if (json.ok) {
        setMonthlySummary(json.summary);
      } else {
        setMonthlySummary(null);
      }
    } catch (err) {
      console.error('Failed to load monthly summary', err);
      setMonthlySummary(null);
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    fetch('/api/attendance/sheet')
      .then(r => r.json())
      .then((j) => {
        if (!mounted) return;
        const data = Array.isArray(j.sheet) && j.sheet.length ? j.sheet : [makeEmptyRow(1, COLUMNS)];
        // ensure at least one empty row at end
        if (!data.length || Object.values(data[data.length - 1]).some(Boolean)) data.push(makeEmptyRow(data.length + 1, COLUMNS));
        setSheet(data);
        // initial columns
        setDisplayColumns(COLUMNS.slice());
        setLoading(false);
      })
      .catch(() => {
        setSheet([makeEmptyRow(1, COLUMNS), makeEmptyRow(2, COLUMNS)]);
        setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    loadMonthlySummary(summaryMonth);
  }, [summaryMonth]);

  useEffect(() => {
    const loadFingerprint = async () => {
      await Promise.all([loadFingerprintRecords(), loadFingerprintHistory()]);
    };
    loadFingerprint();
  }, [fingerprintPage, fingerprintPageSize, historyPage, historyPageSize]);

  const parseApiResponse = async (res: Response, fallbackMessage: string) => {
    const contentType = res.headers.get('content-type') ?? '';
    let json: any = {};
    if (contentType.includes('application/json')) {
      try {
        json = await res.json();
      } catch {
        json = { error: fallbackMessage };
      }
    } else {
      const text = await res.text();
      json = { error: text || fallbackMessage };
    }
    if (!res.ok) {
      throw new Error(json?.error || fallbackMessage);
    }
    return json;
  };

  const loadFingerprintRecords = async () => {
    setFingerprintError(null);
    try {
      const query = new URLSearchParams();
      if (fingerprintSearch) query.set('q', fingerprintSearch);
      if (fingerprintStartDate) query.set('startDate', fingerprintStartDate);
      if (fingerprintEndDate) query.set('endDate', fingerprintEndDate);
      query.set('page', String(fingerprintPage));
      query.set('pageSize', String(fingerprintPageSize));
      const res = await fetch(`/api/hr-admin/attendance/fingerprint/records?${query.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await parseApiResponse(res, 'Failed to load fingerprint records');
      setFingerprintRecords(Array.isArray(json.data) ? json.data : []);
      setFingerprintTotal(typeof json.total === 'number' ? json.total : null);
      setFingerprintDeductionTotals(Array.isArray(json.deductionTotals) ? json.deductionTotals : []);
      setFingerprintDeductionGrandTotal(typeof json.grandTotalDeduction === 'number' ? json.grandTotalDeduction : 0);
    } catch (err: any) {
      setFingerprintError(err?.message || String(err));
    }
  };

  const loadFingerprintHistory = async () => {
    setFingerprintError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(historyPage));
      params.set('pageSize', String(historyPageSize));
      const res = await fetch(`/api/hr-admin/attendance/fingerprint/history?${params.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await parseApiResponse(res, 'Failed to load import history');
      setFingerprintHistory(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) {
      setFingerprintError(err?.message || String(err));
    }
  };

  const handleFingerprintFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFingerprintFile(file);
    setFingerprintMessage(file ? `Ready to import ${file.name}` : null);
    setFingerprintError(null);
  };

  const importFingerprintRecords = async (force = false) => {
    if (!selectedFingerprintFile) {
      setFingerprintError('Please select an Excel file first.');
      return;
    }

    setImportingFingerprint(true);
    setFingerprintError(null);
    setFingerprintMessage(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFingerprintFile);
      const url = `/api/hr-admin/attendance/fingerprint/import${force ? '?force=true' : ''}`;
      const res = await fetch(url, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const detailed = Array.isArray(json?.errors) && json.errors.length > 0 ? json.errors.slice(0, 3).join('; ') : undefined;
        setFingerprintError(detailed ? `${json?.error || 'Import failed.'} ${detailed}` : json?.error || 'Import failed.');
        return;
      }

      if (json.duplicateCount > 0 && !force) {
        const confirmed = confirm(
          `Found ${json.duplicateCount} duplicate attendance records for the same employee and date. Re-importing will overwrite existing imported records. Continue?`
        );
        if (confirmed) {
          await importFingerprintRecords(true);
          return;
        }
      }

      setFingerprintMessage(
        `Import completed. ${json.successCount} record(s) imported.` +
          (json.duplicateCount ? ` ${json.duplicateCount} duplicate(s) ${force ? 'overwritten' : 'skipped'}.` : '') +
          (json.errorCount ? ` ${json.errorCount} invalid row(s) were skipped.` : '')
      );
      setSelectedFingerprintFile(null);
      setFingerprintSearch('');
      setFingerprintPage(1);
      setHistoryPage(1);
      await Promise.all([loadFingerprintRecords(), loadFingerprintHistory()]);
    } catch (err: any) {
      setFingerprintError(err?.message || String(err));
    } finally {
      setImportingFingerprint(false);
    }
  };

  const applyFingerprintFilters = async () => {
    setFingerprintPage(1);
    await loadFingerprintRecords();
  };

  const fingerprintPageCount = fingerprintTotal !== null ? Math.ceil(fingerprintTotal / fingerprintPageSize) : 1;

  const scheduleSave = (nextSheet: any[]) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      fetch('/api/attendance/sheet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sheet: nextSheet }) });
    }, 800);
  };

  const updateCell = (rowIndex: number, colKey: string, value: string) => {
    const next = sheet.slice();
    next[rowIndex] = { ...next[rowIndex], [colKey]: value };
    // auto expand when last row has content
    const last = next[next.length - 1];
    const lastHasContent = last && Object.entries(last).some(([k, v]) => k !== 'id' && (v !== null && v !== undefined && String(v).trim() !== ''));
    if (lastHasContent) next.push(makeEmptyRow(next.length + 1));
    setSheet(next);
    scheduleSave(next);
  };

  const insertRow = (atIndex: number) => {
    const next = sheet.slice();
    next.splice(atIndex, 0, makeEmptyRow(next.length + 1, displayColumns));
    setSheet(next);
    scheduleSave(next);
  };

  const deleteRow = (atIndex: number) => {
    if (!confirm('Delete this row?')) return;
    const next = sheet.slice();
    next.splice(atIndex, 1);
    if (next.length === 0) next.push(makeEmptyRow(1));
    setSheet(next);
    scheduleSave(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = e.currentTarget as HTMLDivElement;
    const row = Number(el.getAttribute('data-row'));
    const col = Number(el.getAttribute('data-col'));
    if (isNaN(row) || isNaN(col)) return;
    let targetRow = row;
    let targetCol = col;
    if (e.key === 'ArrowDown') targetRow = Math.min(sheet.length - 1, row + 1);
    if (e.key === 'ArrowUp') targetRow = Math.max(0, row - 1);
    if (e.key === 'ArrowLeft') targetCol = Math.max(0, col - 1);
    if (e.key === 'ArrowRight' || e.key === 'Tab') { e.preventDefault(); targetCol = Math.min(displayColumns.length - 1, col + 1); }
    if (e.key === 'Enter') { e.preventDefault(); targetRow = Math.min(sheet.length - 1, row + 1); }
    if (targetRow !== row || targetCol !== col) {
      const selector = `[data-row="${targetRow}"][data-col="${targetCol}"]`;
      const next = tableRef.current?.querySelector(selector) as HTMLElement | null;
      next?.focus();
    }
  };

  const doPrint = () => {
    const tableHtml = tableRef.current?.outerHTML || '';
    if (!tableHtml) return;
    openPrintableTable({
      title: "Attendance",
      tableHtml,
    });
  };

  const handlePrintDeductions = () => {
    if (!deductionTableRef.current) return;
    openPrintableTable({
      title: "Deduction Summary",
      subtitle: `Total deduction: ${fingerprintDeductionGrandTotal.toLocaleString()} Ks`,
      tableHtml: deductionTableRef.current.outerHTML,
    });
  };

  const submitDailyAttendance = async () => {
    const rows = sheet
      .filter((r) => r && Object.values(r).some((v) => v && v !== r.id))
      .map((r) => {
        const next = { ...r };
        delete next.id;
        return next;
      });
    if (!rows.length) return alert('No attendance rows to submit for today.');

    try {
      const res = await fetch('/api/attendance/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, sheet: rows }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error('Submit failed', j);
        return alert('Attendance submission failed. Please try again.');
      }

      setSubmitMessage("Today's attendance has been submitted and archived.");
      setSheet([makeEmptyRow(1, COLUMNS)]);
      setDisplayColumns(COLUMNS.slice());
      loadMonthlySummary(summaryMonth);
      setTimeout(() => setSubmitMessage(null), 5000);
    } catch (err) {
      console.error('Submit request failed', err);
      alert('Attendance submission failed. Please try again.');
    }
  };

  const exportToXlsx = async (rows: any[], filename = 'attendance.xlsx') => {
    try {
      const XLSX = await import('xlsx');
      const exportRows = rows.map(r => {
        const out: any = {};
        for (const c of displayColumns) out[c] = r[c] ?? '';
        return out;
      });
      const ws = XLSX.utils.json_to_sheet(exportRows, { header: displayColumns });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
      XLSX.writeFile(wb, filename);
    } catch (err) {
      console.error('Export failed', err);
      alert('Export to Excel failed.');
    }
  };

  const exportMonthlySummary = () => {
    if (!monthlySummary || !Array.isArray(monthlySummary.employeeSummaries)) return alert('No monthly summary to export');
    const rows = monthlySummary.employeeSummaries.map((row: any) => ({
      EmployeeId: row.employeeId,
      Name: row.name,
      Department: row.department,
      Month: row.month,
      DaysRecorded: row.daysRecorded,
      PresentDays: row.presentDays,
      AbsentDays: row.absentDays,
      LateCount: row.lateCount,
      TotalLateMinutes: row.totalLateMinutes,
      TotalWorkHours: row.totalWorkHours,
      TotalOtHours: row.totalOtHours,
      HolidayDays: row.holidayDays,
      WeekendDays: row.weekendDays,
    }));
    exportToXlsx(rows, `attendance_summary_${summaryMonth}.xlsx`);
  };

  const activeStaffIdFilter = (staffIdSearch.trim() || staffIdFilter).toLowerCase();
  const filteredEmployeeSummaries = monthlySummary?.employeeSummaries && activeStaffIdFilter
    ? monthlySummary.employeeSummaries.filter((row: any) =>
        String(row.employeeId).toLowerCase().includes(activeStaffIdFilter)
        || String(row.name).toLowerCase().includes(activeStaffIdFilter)
      )
    : monthlySummary?.employeeSummaries || [];
  const filledRowCount = sheet.filter((r) => r && Object.values(r).some((v) => v && v !== r.id)).length;

  if (loading) return <div className="p-6">Loading attendance sheet…</div>;

  return (
    <div className="page-container">
      <div className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">HR Attendance</p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Daily Attendance Sheet</h1>
          <p className="max-w-2xl text-sm leading-7 text-slate-600">Manage daily attendance records and fingerprint imports with a clean and responsive interface.</p>
        </div>
      </div>

      <div className="surface-card p-6 shadow-sm mb-6">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_auto] lg:items-center">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Import Attendance</p>
            <h2 className="text-2xl font-semibold text-slate-900">Upload Fingerprint Excel</h2>
            <p className="max-w-2xl text-sm leading-6 text-slate-500">Select your fingerprint export file and import attendance records into the system.</p>
          </div>

          <div className="grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm">
              <span className="text-slate-500">Select Excel file</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFingerprintFileChange}
                className="min-w-0 text-sm text-slate-900"
              />
            </label>
            <button
              type="button"
              onClick={() => importFingerprintRecords(false)}
              disabled={!selectedFingerprintFile || importingFingerprint}
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importingFingerprint ? 'Importing...' : 'Import Excel'}
            </button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {fingerprintMessage ? (
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{fingerprintMessage}</div>
          ) : null}
          {fingerprintError ? (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">{fingerprintError}</div>
          ) : null}
        </div>
      </div>

      <div className="surface-card p-6 shadow-sm mb-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Imported Attendance Records</h3>
              <p className="text-sm text-slate-500">Search, filter by date, and review records imported from fingerprint files.</p>
            </div>
            <div className="flex flex-col gap-3 sm:items-end">
              <div className="grid w-full gap-2 sm:auto-cols-fr sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Search by employee or name"
                  value={fingerprintSearch}
                  onChange={(e) => setFingerprintSearch(e.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none"
                />
                <input
                  type="date"
                  value={fingerprintStartDate}
                  onChange={(e) => setFingerprintStartDate(e.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none"
                />
                <input
                  type="date"
                  value={fingerprintEndDate}
                  onChange={(e) => setFingerprintEndDate(e.target.value)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={applyFingerprintFilters}
                  className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                >
                  Apply filters
                </button>
                <button
                  type="button"
                  onClick={() => { setFingerprintSearch(''); setFingerprintStartDate(''); setFingerprintEndDate(''); setFingerprintPage(1); }}
                  className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-200"
                >
                  Clear filters
                </button>
              </div>
            </div>
          </div>
          {fingerprintDeductionTotals.length > 0 ? (
            <div className="mb-4 overflow-x-auto rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Deduction Summary</p>
                  <h4 className="text-lg font-semibold text-slate-900">Total Deduction by Employee</h4>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <div>Total deduction: {fingerprintDeductionGrandTotal.toLocaleString()} Ks</div>
                  <button type="button" onClick={handlePrintDeductions} className="rounded-2xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700">Print</button>
                </div>
              </div>
              <table ref={deductionTableRef} className="min-w-full text-left text-sm text-slate-700">
                <thead className="border-b border-slate-200 bg-white text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Records</th>
                    <th className="px-4 py-3">Total Deduction (Ks)</th>
                  </tr>
                </thead>
                <tbody>
                  {fingerprintDeductionTotals.map((summary) => (
                    <tr key={`${summary.employeeId}|||${summary.employeeName}`} className="border-b border-slate-200 even:bg-slate-50">
                      <td className="px-4 py-3">{summary.employeeId || 'Unknown'}</td>
                      <td className="px-4 py-3">{summary.employeeName || 'Unknown'}</td>
                      <td className="px-4 py-3">{summary.recordCount}</td>
                      <td className="px-4 py-3">{summary.totalDeduction.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-slate-50">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead className="border-b border-slate-200 bg-white text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Arrival Late (min)</th>
                  <th className="px-4 py-3">Departure Early (min)</th>
                  <th className="px-4 py-3">Deduction (Ks)</th>
                </tr>
              </thead>
              <tbody>
                {fingerprintRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-5 text-sm text-slate-500">No imported attendance records found.</td>
                  </tr>
                ) : fingerprintRecords.map((record) => {
                  const hasAttendanceTime = Boolean(record.checkInTime || record.checkOutTime);
                  const deduction = hasAttendanceTime
                    ? computeOfficeTimeDeduction(record.checkInTime, record.checkOutTime, record.basicSalary, record.status)
                    : null;
                  return (
                    <tr key={record.id} className="border-b border-slate-200 even:bg-slate-50">
                      <td className="px-4 py-3">{record.employeeId}</td>
                      <td className="px-4 py-3">{record.employeeName}</td>
                      <td className="px-4 py-3">{record.date}</td>
                      <td className="px-4 py-3">{record.checkInTime || '—'}</td>
                      <td className="px-4 py-3">{record.checkOutTime || '—'}</td>
                      <td className="px-4 py-3">{record.status}</td>
                      <td className="px-4 py-3">
                        {hasAttendanceTime
                          ? deduction?.arrivalMinutesLate ?? '—'
                          : record.arrivalMinutesLate ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        {hasAttendanceTime
                          ? deduction?.departureMinutesEarly ?? '—'
                          : record.departureMinutesEarly ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        {(() => {
                          const storedDeduction = Number(record.deductionAmount ?? 0);
                          const displayDeduction = storedDeduction > 0 || !hasAttendanceTime
                            ? storedDeduction
                            : (deduction?.deductionAmount ?? deduction?.totalMonetaryDeduction ?? 0);
                          return displayDeduction.toLocaleString();
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-600">
            <div>{fingerprintTotal !== null ? `Showing ${Math.min((fingerprintPage - 1) * fingerprintPageSize + 1, fingerprintTotal)}-${Math.min(fingerprintPage * fingerprintPageSize, fingerprintTotal)} of ${fingerprintTotal}` : 'No records'}</div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={fingerprintPage <= 1}
                onClick={() => setFingerprintPage((page) => Math.max(1, page - 1))}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={fingerprintTotal !== null && fingerprintPage >= fingerprintPageCount}
                onClick={() => setFingerprintPage((page) => page + 1)}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}