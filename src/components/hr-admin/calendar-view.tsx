"use client";

import { useState, useTransition, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  AlertTriangle,
  Check,
  Users,
  Clock,
  AlertCircle,
} from "lucide-react";
import { formatDate, normalizeName } from "@/lib/utils";
import {
  createCompanyHoliday,
  deleteCompanyHoliday,
  createRestrictedDate,
  updateRestrictedDate,
  deleteRestrictedDate,
} from "@/app/actions/hr-admin/calendar";
import {
  createManagerRestrictedDate,
  updateManagerRestrictedDate,
  deleteManagerRestrictedDate,
} from "@/app/actions/manager/restrictedDates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/alert";

type Holiday = {
  id: string;
  name: string;
  date: string | Date;
  description: string | null;
};

type Restricted = {
  id: string;
  name: string;
  date: string | Date;
  description: string | null;
};

type LeaveRequest = {
  id: string;
  userId: string;
  leaveType: string;
  startDate: string | Date;
  endDate: string | Date;
  status: string;
  reason: string | null;
  user: {
    name: string;
    position: string | null;
    departmentName: string | null;
    departmentId: string | null;
  };
};

export function CalendarView({
  holidays: initialHolidays,
  restrictedDates: initialRestrictedDates,
  leaveRequests,
  userRole = "HR_ADMIN",
  userTeamName,
}: {
  holidays: Holiday[];
  restrictedDates: Restricted[];
  leaveRequests: LeaveRequest[];
  userRole?: "HR_ADMIN" | "MANAGER" | "EMPLOYEE";
  userTeamName?: string;
}) {
  const router = useRouter();
  const [holidays, setHolidays] = useState<Holiday[]>(initialHolidays);
  const [restrictedDates, setRestrictedDates] = useState<Restricted[]>(initialRestrictedDates);

  // Calendar Date State (Current viewed year and month)
  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  // Local Action States
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Modals / Details Dialog State
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [holidayFormOpen, setHolidayFormOpen] = useState(false);
  const [restrictedFormOpen, setRestrictedFormOpen] = useState(false);

  // Auto-clear transient errors after 4 seconds
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  // Real-time updates for staff, managers and HR via SSE
  useEffect(() => {
    if (userRole !== "EMPLOYEE" && userRole !== "MANAGER" && userRole !== "HR_ADMIN") return;
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/events/stream");

      const handleGeneric = (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data || "{}");
          // generic message: ignore
        } catch (err) {}
      };

      const normalizedUserTeamName = normalizeName(userTeamName);
      const isRestrictedRelevant = (restricted: any) => {
        if (!restricted) return false;
        if (userRole === "HR_ADMIN") return restricted.managerId == null;
        if (!restricted.teamName || normalizeName(restricted.teamName) === "all") return true;
        if (!normalizedUserTeamName) return false;
        return normalizeName(restricted.teamName) === normalizedUserTeamName;
      };

      es.onmessage = handleGeneric;

      const makeHandler = (fn: (payload: any) => void) => (e: any) => {
        try {
          const data = JSON.parse(e.data || "{}");
          fn(data);
        } catch (err) {
          // ignore
        }
      };

      es.addEventListener("holiday:created", makeHandler((p) => setHolidays((s) => [...s, p.holiday])));
      es.addEventListener("holiday:deleted", makeHandler((p) => setHolidays((s) => s.filter((h) => h.id !== p.id))));
      es.addEventListener("restricted:created", makeHandler((p) => {
        if (isRestrictedRelevant(p.restricted)) {
          setRestrictedDates((s) => [...s.filter((r) => r.id !== p.restricted.id), p.restricted]);
        }
      }));
      es.addEventListener("restricted:deleted", makeHandler((p) => setRestrictedDates((s) => s.filter((r) => r.id !== p.id))));
      es.addEventListener("restricted:updated", makeHandler((p) => {
        if (isRestrictedRelevant(p.updated)) {
          setRestrictedDates((s) => [...s.filter((r) => r.id !== p.updated.id), p.updated]);
        } else {
          setRestrictedDates((s) => s.filter((r) => r.id !== p.updated.id));
        }
      }));

      es.onerror = () => {
        // close on error
        if (es) {
          es.close();
          es = null;
        }
      };
    } catch (e) {
      // ignore
    }
    return () => {
      if (es) es.close();
    };
  }, [userRole, userTeamName]);

  // Month names
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Helper date conversions
  function toLocalDateString(date: Date) {
    const d = new Date(date);
    const m = "" + (d.getMonth() + 1);
    const day = "" + d.getDate();
    const y = d.getFullYear();
    return [y, m.padStart(2, "0"), day.padStart(2, "0")].join("-");
  }

  function toInputDateValue(date: string | Date) {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, "0");
    const day = `${d.getDate()}`.padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  // Navigate Months
  function prevMonth() {
    setCurrentDate(new Date(year, month - 1, 1));
  }

  function nextMonth() {
    setCurrentDate(new Date(year, month + 1, 1));
  }

  // Get Calendar days grid
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sun, 6 = Sat

  const calendarDays: (Date | null)[] = [];
  // Add empty spaces for offset days
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null);
  }
  // Add days of the month
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push(new Date(year, month, i));
  }

  // Build a memoized map of day -> events to avoid O(days * leaves) work on every render
  const dayEventsMap = useMemo(() => {
    const map = new Map<string, { holiday?: Holiday | undefined; restricted?: Restricted | undefined; activeLeaves: LeaveRequest[]; deptBreakdown: Record<string, { count: number; pendingCount: number; approvedCount: number }> }>();

    // helper to ensure an entry exists
    const ensure = (dateStr: string) => {
      if (!map.has(dateStr)) {
        map.set(dateStr, { activeLeaves: [], deptBreakdown: {} });
      }
      return map.get(dateStr)!;
    };

    // holidays
    holidays.forEach((h) => {
      const key = toLocalDateString(new Date(h.date));
      const e = ensure(key);
      e.holiday = h;
    });

    // restricted
    restrictedDates.forEach((r) => {
      const key = toLocalDateString(new Date(r.date));
      const e = ensure(key);
      e.restricted = r;
    });

    // leaves: iterate requests once and mark covered dates within the viewed month
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month, daysInMonth, 23, 59, 59, 999);

    leaveRequests.forEach((req) => {
      const start = new Date(req.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(req.endDate);
      end.setHours(23, 59, 59, 999);

      // clamp to month window to avoid iterating outside current view
      const from = start > monthStart ? start : monthStart;
      const to = end < monthEnd ? end : monthEnd;
      if (from > to) return; // no overlap

      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
        const key = toLocalDateString(new Date(d));
        const e = ensure(key);
        e.activeLeaves.push(req);
        const deptName = (req.user && req.user.departmentName) || "Unassigned";
        if (!e.deptBreakdown[deptName]) e.deptBreakdown[deptName] = { count: 0, pendingCount: 0, approvedCount: 0 };
        e.deptBreakdown[deptName].count++;
        if (req.status === "PENDING") e.deptBreakdown[deptName].pendingCount++;
        else e.deptBreakdown[deptName].approvedCount++;
      }
    });

    return map;
  }, [holidays, restrictedDates, leaveRequests, year, month, daysInMonth]);

  function handleAddHoliday(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const name = fd.get("name") as string;
    const dateStr = fd.get("date") as string;
    const desc = fd.get("description") as string;

    startTransition(async () => {
      try {
        const res = await createCompanyHoliday(name, dateStr, desc);
        setSuccess(`Public holiday "${name}" added.`);
        setHolidays((prev) => [
          ...prev,
          { id: res.holiday?.id || Math.random().toString(), name, date: new Date(dateStr), description: desc },
        ]);
        setHolidayFormOpen(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add public holiday");
      }
    });
  }

  function handleDeleteHoliday(id: string) {
    if (!confirm("Are you sure you want to remove this public holiday?")) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteCompanyHoliday(id);
        setHolidays((prev) => prev.filter((h) => h.id !== id));
        setSuccess("Public holiday removed.");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to remove public holiday");
      }
    });
  }

  // Add restricted date
  function handleAddRestricted(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const name = fd.get("name") as string;
    const dateStr = fd.get("date") as string;
    const desc = fd.get("description") as string;
    const editId = (e.currentTarget as HTMLFormElement).dataset.editId || null;

    startTransition(async () => {
      try {
        if (editId) {
          const team = userRole === "MANAGER" ? userTeamName : (e.currentTarget as HTMLFormElement).dataset.team || (fd.get("teamName") as string) || undefined;
          if (userRole === "MANAGER") {
            await updateManagerRestrictedDate(editId, name, dateStr, desc, team);
          } else {
            await updateRestrictedDate(editId, name, dateStr, desc, team);
          }
          setRestrictedDates((prev) => prev.map(r => r.id === editId ? { ...r, name, date: new Date(dateStr), description: desc } : r));
          setSuccess(`Restricted date "${name}" updated.`);
          delete (e.currentTarget as HTMLFormElement).dataset.editId;
        } else {
          const team = userRole === "MANAGER" ? userTeamName : (fd.get("teamName") as string) || undefined;
          const res = userRole === "MANAGER"
            ? await createManagerRestrictedDate(name, dateStr, desc, team)
            : await createRestrictedDate(name, dateStr, desc, team);
          setSuccess(`Restricted date "${name}" added.`);
          setRestrictedDates((prev) => {
            const newRestricted = { id: res.restricted?.id || Math.random().toString(), name, date: new Date(dateStr), description: desc };
            return [...prev.filter((r) => r.id !== newRestricted.id), newRestricted];
          });
        }
        setRestrictedFormOpen(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to restrict date");
      }
    });
  }

  // Delete restricted date
  function handleDeleteRestricted(id: string) {
    if (!confirm("Are you sure you want to remove restrictions from this date?")) return;
    setError(null);
    startTransition(async () => {
      try {
        if (userRole === "MANAGER") {
          await deleteManagerRestrictedDate(id);
        } else {
          await deleteRestrictedDate(id);
        }
        setRestrictedDates((prev) => prev.filter((r) => r.id !== id));
        setSuccess("Restricted date removed.");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to remove restriction");
      }
    });
  }

  // Details for selected day modal
  const selectedDayInfo = selectedDay ? dayEventsMap.get(toLocalDateString(selectedDay)) || { activeLeaves: [], deptBreakdown: {} } : null;
  const managedHolidays = holidays.filter((holiday) => typeof holiday.id === "string" && !holiday.id.startsWith("greg-"));

  return (
    <div className="space-y-6">
      {success && (
        <Alert variant="success" title="Success" onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {error && (
        <Alert variant="error" title="Error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* transient errors auto-cleared by effect */}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        {/* MONTHLY CALENDAR GRID */}
        <Card className="rounded-3xl border border-slate-200/60 shadow-sm bg-white overflow-hidden">
          <CardContent className="p-6">
            {/* Header controls */}
            <div className="flex items-center justify-between pb-6 border-b">
              <h2 className="text-xl font-semibold text-slate-900">
                {months[month]} {year}
              </h2>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg" onClick={prevMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-3 h-8 rounded-lg text-xs font-semibold text-slate-700"
                  onClick={() => setCurrentDate(new Date())}
                >
                  Today
                </Button>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-lg" onClick={nextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Calendar grid */}
            <div className="mt-6">
              {/* Day names */}
              <div className="grid grid-cols-7 gap-1 text-center font-semibold text-xs tracking-wider text-muted-foreground/80 uppercase py-2">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              {/* Day cells */}
              <div className="grid grid-cols-7 gap-1.5 mt-2">
                {calendarDays.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="h-28 bg-secondary/50 border border-border rounded-xl" />;
                  }

                  const dateKey = toLocalDateString(day);
                  const dayInfo = dayEventsMap.get(dateKey) || { activeLeaves: [], deptBreakdown: {} };
                  const { holiday, restricted, activeLeaves, deptBreakdown } = dayInfo;
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  const isToday = toLocalDateString(day) === toLocalDateString(new Date());
                  const isHoliday = Boolean(holiday);

                  const disabledClick = Boolean(restricted);
                  // decide base classes based on priority: today -> holiday -> restricted -> weekend -> normal
                  const baseClass = isToday
                    ? "border-sky-500 bg-sky-50/20"
                    : isHoliday
                    ? "border-emerald-200 bg-emerald-50"
                    : restricted
                    ? "border-rose-200 bg-rose-50"
                    : isWeekend
                    ? "border-slate-300 bg-slate-100/80"
                    : "border-border bg-card";

                  return (
                    <div
                      key={day.getTime()}
                      onClick={() => {
                        if (disabledClick) return;
                        setSelectedDay(day);
                      }}
                      role="button"
                      aria-disabled={disabledClick}
                      title={disabledClick ? "Restricted: leave cannot be requested on this date" : undefined}
                      className={`h-28 border rounded-2xl p-2 flex flex-col justify-between ${disabledClick ? "cursor-not-allowed opacity-95 pointer-events-none" : "cursor-pointer group hover:border-sky-500 hover:shadow-md"} transition-all ${baseClass} ${restricted ? "ring-1 ring-rose-400/40" : ""}`}
                    >
                      <div className="flex justify-between items-center">
                        {/* Status Dots */}
                        <div className="flex gap-1">
                          {holiday && <span className="h-2 w-2 rounded-full bg-emerald-500" title="Company Holiday" />}
                          {restricted && <span className="h-2 w-2 rounded-full bg-rose-500" title="Restricted Leave Date" />}
                          {activeLeaves.length > 0 && <span className="h-2 w-2 rounded-full bg-sky-500" title="Staff on Leave" />}
                        </div>
                        {/* Day Number */}
                        <span
                          className={`text-sm font-semibold h-6 w-6 flex items-center justify-center rounded-full ${
                            isToday ? "bg-sky-600 text-white font-bold" : "text-foreground"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                      </div>

                      {/* Overlaps and breakdown */}
                      <div className="space-y-1 mt-1 flex-1 flex flex-col justify-end overflow-hidden">
                        {holiday && (
                          <div className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md truncate">
                            🎉 {holiday.name}
                          </div>
                        )}
                        {restricted && (
                          <div className="text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-md truncate">
                            ⚠️ Restricted Date
                          </div>
                        )}

                        {/* Leave distribution */}
                        {Object.keys(deptBreakdown).length > 0 && (
                          <div className="flex flex-col gap-0.5 max-h-12 overflow-hidden">
                            {Object.entries(deptBreakdown).slice(0, 2).map(([dept, data]) => (
                              <div
                                key={dept}
                                className="text-[9px] font-medium text-slate-600 bg-slate-100 border border-slate-200/50 rounded-md px-1 py-0.5 flex justify-between truncate"
                              >
                                <span className="truncate">{dept}</span>
                                <span className="font-bold text-sky-700">{data.count}</span>
                              </div>
                            ))}
                            {Object.keys(deptBreakdown).length > 2 && (
                              <div className="text-[8px] text-center text-slate-400 font-semibold">
                                + {Object.keys(deptBreakdown).length - 2} more depts
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SIDE PANELS (Holidays & Restrictions management) */}
        <div className="space-y-6">
          {/* Legend and stats */}
          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Calendar Legend</h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                  </span>
                  <span className="text-slate-600">Weekend</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-lg bg-emerald-100 border border-emerald-300 flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-slate-600">Public Holiday</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  </span>
                  <span className="text-slate-600">Restricted Leave Date</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-lg bg-sky-100 border border-sky-300 flex items-center justify-center">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  </span>
                  <span className="text-slate-600">Employees on Leave</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-semibold text-slate-900">Public Holidays</h3>
                {userRole === "HR_ADMIN" ? (
                  <Button size="sm" variant="ghost" className="h-8 px-2 rounded-lg text-emerald-600 hover:bg-emerald-50" onClick={() => setHolidayFormOpen(true)}>
                    <Plus className="h-4 w-4 mr-1" /> Add
                  </Button>
                ) : null}
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {managedHolidays.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">No custom public holidays configured.</p>
                ) : (
                  managedHolidays.map((holiday) => (
                    <div key={holiday.id} className="flex justify-between items-center p-2 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{holiday.name}</p>
                        <p className="text-slate-500">{formatDate(holiday.date)}</p>
                      </div>
                      {userRole === "HR_ADMIN" ? (
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50" onClick={() => handleDeleteHoliday(holiday.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl shadow-sm">
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-semibold text-slate-900">Restricted Dates</h3>
                {userRole !== "EMPLOYEE" ? (
                  <Button size="sm" variant="ghost" className="h-8 px-2 rounded-lg text-amber-600 hover:bg-amber-50" onClick={() => setRestrictedFormOpen(true)}>
                    <Plus className="h-4 w-4 mr-1" /> Restrict
                  </Button>
                ) : null}
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {restrictedDates.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">No restricted dates configured.</p>
                ) : (
                  restrictedDates.map((r) => (
                    <div key={r.id} className="flex justify-between items-center p-2 rounded-xl bg-secondary/50 border border-border text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{r.name}</p>
                        <p className="text-slate-500">{formatDate(r.date)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {userRole !== "EMPLOYEE" ? (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-amber-600 hover:bg-amber-50" onClick={() => {
                          // open edit modal prefilled
                          const elName = document.getElementById('r-name') as HTMLInputElement | null;
                          const elDate = document.getElementById('r-date') as HTMLInputElement | null;
                          const elDesc = document.getElementById('r-desc') as HTMLInputElement | null;
                          const elTeam = document.getElementById('r-team') as HTMLInputElement | null;
                          if (elName) elName.value = r.name;
                          if (elDate) elDate.value = toInputDateValue(r.date);
                          if (elDesc) elDesc.value = r.description || '';
                          if (elTeam) elTeam.value = (r as any).teamName || '';
                          // store id in form dataset
                          const form = document.querySelector('form') as HTMLFormElement | null;
                          if (form) {
                            form.dataset.editId = r.id;
                            if ((r as any).teamName) {
                              form.dataset.team = (r as any).teamName;
                            } else {
                              delete form.dataset.team;
                            }
                          }
                          setRestrictedFormOpen(true);
                          }}>Edit</Button>
                        ) : null}
                        {userRole !== "EMPLOYEE" ? (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50" onClick={() => handleDeleteRestricted(r.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* DAY DETAILS DIALOG */}
      <Dialog
        open={selectedDay !== null}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? formatDate(selectedDay) : "Day details"}
        size="md"
      >
        {selectedDay && selectedDayInfo && (
          <div className="space-y-4">
            {/* Indicators */}
            {selectedDayInfo.holiday && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-emerald-800 text-sm">
                <Check className="h-4 w-4 text-emerald-600" />
                <div>
                  <p className="font-semibold">Company Holiday: {selectedDayInfo.holiday.name}</p>
                  {selectedDayInfo.holiday.description && <p className="text-xs mt-0.5 text-emerald-700">{selectedDayInfo.holiday.description}</p>}
                </div>
              </div>
            )}

            {selectedDayInfo.restricted && (
              <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-100 p-3 text-amber-800 text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <div>
                  <p className="font-semibold">Restricted Leave Date: {selectedDayInfo.restricted.name}</p>
                  {selectedDayInfo.restricted.description && <p className="text-xs mt-0.5 text-amber-700">{selectedDayInfo.restricted.description}</p>}
                </div>
              </div>
            )}

            {/* Department Summary */}
            {Object.keys(selectedDayInfo.deptBreakdown).length > 0 ? (
              <div className="space-y-3 border rounded-xl p-4 bg-slate-50/50">
                <h4 className="text-xs uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Department Distribution
                </h4>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(selectedDayInfo.deptBreakdown).map(([dept, data]) => (
                    <Badge key={dept} variant="muted" className="bg-white border-slate-200 text-slate-700 font-semibold px-2.5 py-1">
                      {dept}: <span className="text-sky-600 ml-1 font-bold">{data.count}</span> on leave
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              !selectedDayInfo.holiday && !selectedDayInfo.restricted && (
                <div className="text-center py-6 text-slate-500 text-sm border border-dashed rounded-xl">
                  <Clock className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                  No leave scheduled or holidays configured for this date.
                </div>
              )
            )}

            {/* Employees List */}
            {selectedDayInfo.activeLeaves.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs uppercase font-bold tracking-wider text-slate-500">Employees on Leave</h4>
                <div className="divide-y rounded-xl border bg-white overflow-hidden max-h-48 overflow-y-auto">
                  {selectedDayInfo.activeLeaves.map((leave) => (
                    <div key={leave.id} className="flex justify-between items-center px-4 py-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{leave.user.name}</p>
                        <p className="text-slate-500">{leave.user.position || "Staff"} | {leave.user.departmentName || "Unassigned"}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant={leave.status === "APPROVED" ? "success" : "muted"}>
                          {leave.status}
                        </Badge>
                        <p className="mt-1 text-[10px] text-slate-400 font-bold uppercase">{leave.leaveType}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions for this day */}
            <div className="flex gap-2 justify-end border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setSelectedDay(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* HOLIDAY FORM DIALOG */}
      <Dialog open={holidayFormOpen} onClose={() => setHolidayFormOpen(false)} title="Add Public Holiday">
        <form onSubmit={handleAddHoliday} className="space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800 leading-relaxed">
            <AlertCircle className="h-4 w-4 inline mr-1 text-emerald-600" />
            Public holidays will appear on all calendars and block leave requests for the selected day.
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-name">Holiday Name *</Label>
            <Input id="h-name" name="name" required placeholder="e.g. National Day" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-date">Date *</Label>
            <Input id="h-date" type="date" name="date" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-desc">Description</Label>
            <Input id="h-desc" name="description" placeholder="Optional note" />
          </div>
          <div className="flex gap-2 justify-end border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setHolidayFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>Save Holiday</Button>
          </div>
        </form>
      </Dialog>

      {/* RESTRICTED DATE FORM DIALOG */}
      <Dialog open={restrictedFormOpen} onClose={() => setRestrictedFormOpen(false)} title="Restrict Leaves for Specific Date">
        <form onSubmit={handleAddRestricted} className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800 leading-relaxed">
            <AlertCircle className="h-4 w-4 inline mr-1 text-amber-600" />
            Restricting a date will highlight it on all calendars to warn managers and staff against submitting leave requests on this date.
          </div>
          <div className="space-y-2">
            <Label htmlFor="r-name">Restriction Name / Event *</Label>
            <Input id="r-name" name="name" required placeholder="e.g. Q3 Sales Summit, Audit Week" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="r-date">Date *</Label>
            <Input id="r-date" type="date" name="date" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="r-desc">Description / Reason</Label>
            <Input id="r-desc" name="description" placeholder="Why is leave restricted on this day?" />
          </div>
          {userRole === "HR_ADMIN" && (
            <div className="space-y-2">
              <Label htmlFor="r-team">Target Department / Team (Optional)</Label>
              <Input id="r-team" name="teamName" placeholder="e.g. Software Department (Leave blank for company-wide)" />
            </div>
          )}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setRestrictedFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Restricting..." : "Apply Restriction"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
