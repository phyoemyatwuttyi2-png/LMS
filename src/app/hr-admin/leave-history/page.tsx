'use client';

import React, { useState, useEffect, useTransition } from 'react';

import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { getLeaveTypeDisplayName } from '@/lib/leaveEntitlements';

interface LeaveRequest {
  id: string;
  leaveType: string;
  status: string;
  reason: string;
  isHalfDay: boolean;
  createdAt: string;
}

interface AttendanceRecord {
  id: string;
  date: string;
  status: string;
  minutesLate: number;
}

interface LeaveBalanceRecord {
  id: string;
  leaveType: string;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
  carriedForward: number;
}

interface EmployeeData {
  id: string;
  name: string;
  employmentType?: string;
  joinDate?: string | null;
  leaveBalances?: LeaveBalanceRecord[];
  leaveRequests: LeaveRequest[];
  attendance: AttendanceRecord[];
}

export default function LeaveHistoryPage() {
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [data, setData] = useState<EmployeeData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPendingAction, startAction] = useTransition();
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // 1. Dropdown Loader
  useEffect(() => {
    fetch('/api/leave/history-leave') 
      .then((res) => {
        if (!res.ok) throw new Error("Dropdown loading error");
        return res.json();
      })
      .then((users) => {
        const rawArray = Array.isArray(users) ? users : [];
        const formattedUsers = rawArray.map((u: any) => ({
          id: u?.id || '',
          name: u?.name || u?.username || u?.email || 'Unnamed Staff'
        })).filter((u: any) => u.id !== '');
        
        setEmployees(formattedUsers);
        if (formattedUsers.length > 0) {
          setSelectedId(formattedUsers[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error("Dropdown error:", err);
        setLoading(false);
      });
  }, []);

  // 2. Fetch Live Specific Profile Data Matrix
  useEffect(() => {
    if (!selectedId || selectedId.trim() === '') return;
    setLoading(true);

    const q = new URLSearchParams({ userId: selectedId, t: String(Date.now()) });
    if (startDate) q.set('startDate', startDate);
    if (endDate) q.set('endDate', endDate);

    fetch(`/api/leave/history-leave?${q.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Ledger loading error");
        return res.json();
      })
      .then((backendData) => {
        setData({
          id: backendData?.id || selectedId,
          name: backendData?.name || 'Unknown Profile',
          employmentType: backendData?.employmentType,
          joinDate: backendData?.joinDate ?? null,
          leaveBalances: Array.isArray(backendData?.leaveBalances) ? backendData.leaveBalances : [],
          leaveRequests: Array.isArray(backendData?.leaveRequests) ? backendData.leaveRequests : [],
          attendance: Array.isArray(backendData?.attendance) ? backendData.attendance : []
        });
        setLoading(false);
      })
      .catch((err) => {
        console.error("Profile payload error:", err);
        setData(null);
        setLoading(false); 
      });
  }, [selectedId, startDate, endDate]);

  if (loading) return <div className="p-6 font-semibold text-gray-600 text-center animate-pulse">Loading Live Balance History...</div>;
  if (!data) return <div className="p-6 text-center text-red-500 font-semibold">No Employee Records Found.</div>;

  // Use leave balances returned from the backend (these follow the active LeavePolicy)
  const balances = data.leaveBalances ?? [];
  const baseSalaryFallback = 0;

  // ─── DAY-BY-DAY CUMULATIVE FINE PROCESSING ENGINE ───
  let totalFineKs = 0;
  let halfDayUnpaidDeductionsCount = 0;
  let totalLateDaysCount = 0;

  const processedAttendance = data.attendance.map((record) => {
    const mins = record.minutesLate || 0;
    let fine = 0;
    let note = "On Time";

    if (record.status === 'LATE' || mins > 3) {
      totalLateDaysCount++;
      
      if (mins >= 4 && mins <= 9) {
        fine = 1000 + ((mins - 4) * 200); 
        note = `Late ${mins} mins: Proportional Fine`;
      } else if (mins === 10) {
        fine = 2000;
        note = "Tier 2 Fine (Exactly 10 mins)";
      } else if (mins > 10 && mins <= 15) {
        fine = 2000 + ((mins - 10) * 250);
        note = `Late ${mins} mins: Incremental Fine`;
      } else if (mins > 15) {
        fine = Math.round((baseSalaryFallback / 30) * 0.5);
        halfDayUnpaidDeductionsCount++;
        note = "Half-Day Unpaid Deduction (>15 mins late)";
      }
    }

    totalFineKs += fine;

    return {
      ...record,
      calculatedFine: fine,
      fineNote: note
    };
  });

  async function handleDelete(requestId: string) {
    if (!confirm('Are you sure you want to delete this pending leave request?')) return;
    startAction(async () => {
      try {
        const { deletePendingLeaveRequest } = await import('@/app/actions/hr-admin/leaveActions');
        const res = await deletePendingLeaveRequest(requestId);
        if (res?.success) {
          setData((d) => d ? { ...d, leaveRequests: d.leaveRequests.filter((r) => r.id !== requestId) } : d);
        } else {
          alert('Failed to delete leave request.');
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Error deleting request');
      }
    });
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Profile Selector Header */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Employee History Viewer</label>
              <select 
                value={selectedId} 
                onChange={(e) => setSelectedId(e.target.value)}
                className="border border-gray-300 p-2.5 rounded-lg w-72 bg-gray-50 font-semibold text-gray-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-500">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>
          </div>
          <div className="text-right text-sm text-gray-500">
            <p>Profile Active Name: <span className="font-bold text-gray-800">{data.name}</span></p>
          </div>
        </div>

        {/* Resignation Submission removed per request */}

        {/* Calculated Leave Balance Tables */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
          <div className="p-4 bg-gray-900 text-white font-bold tracking-wide text-sm uppercase">Leave Balances (per active policy)</div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-200 text-gray-600 text-xs font-bold uppercase tracking-wider">
                <th className="p-4">Leave Type</th>
                <th className="p-4 text-center">Allocated</th>
                <th className="p-4 text-center">Used</th>
                <th className="p-4 text-center">Remaining</th>
                <th className="p-4 text-center">Carried Forward</th>
              </tr>
            </thead>
            <tbody className="text-sm font-medium text-gray-700 divide-y divide-gray-100">
              {balances.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-gray-400 font-medium">No balance records found for this employee.</td></tr>
              ) : (
                balances.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="p-4 font-semibold text-gray-900">{getLeaveTypeDisplayName(b.leaveType)}</td>
                    <td className="p-4 text-center text-gray-500 font-mono">{b.allocatedDays}</td>
                    <td className="p-4 text-center text-blue-600 font-bold font-mono">{b.usedDays}</td>
                    <td className="p-4 text-center font-semibold">{b.remainingDays}</td>
                    <td className="p-4 text-center">{b.carriedForward}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Leave Requests Log Table - Fixed schema matching */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
          <div className="p-4 bg-gray-800 text-white font-bold tracking-wide text-sm uppercase">Manager Leave Action Audit Log</div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-200 text-gray-600 text-xs font-bold uppercase tracking-wider">
                <th className="p-4">Submission Date</th>
                <th className="p-4">Leave Type Category</th>
                <th className="p-4 text-center">Duration Type</th>
                <th className="p-4 text-center">Current Status State</th>
                <th className="p-4">Employee Reason Notes</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-gray-100 text-gray-600">
              {data.leaveRequests.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-gray-400 font-medium">No manager-submitted history actions exist for this profile.</td></tr>
              ) : (
                data.leaveRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="p-4 font-medium text-gray-800">
                      {req.createdAt ? formatDate(req.createdAt) : 'N/A'}
                    </td>
                    <td className="p-4 uppercase font-bold text-xs tracking-wide text-gray-500">
                      {getLeaveTypeDisplayName(req.leaveType) || 'UNSPECIFIED'}
                    </td>
                    <td className="p-4 text-center font-bold text-gray-900">
                      {req.isHalfDay ? "Half Day (0.5)" : "Full Day (1.0)"}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-block px-3 py-1 text-xs rounded-md font-extrabold tracking-wider ${
                        req.status === 'APPROVED' ? 'bg-green-100 text-green-800 border border-green-200' :
                        req.status === 'REJECTED' ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}>{req.status || 'PENDING'}</span>
                    </td>
                    <td className="p-4 text-gray-500 italic max-w-xs truncate">{req.reason || 'No statement provided'}</td>
                    <td className="p-4 text-center">
                      {req.status === 'PENDING' ? (
                        <Button variant="outline" size="sm" onClick={() => handleDelete(req.id)} disabled={isPendingAction} className="h-8 w-8 p-0 border-destructive/20 text-destructive hover:bg-destructive/10">
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}