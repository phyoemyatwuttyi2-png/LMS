"use client";

import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  extendedProps?: any;
  backgroundColor?: string;
  borderColor?: string;
};

export default function ManagerCalendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/manager/calendar`);
      const json = await res.json();
      if (res.ok && json.success) {
        const evts = json.data.map((l: any) => {
          const title = `${l.userName ?? "Staff"} — ${l.leaveType} (${l.status})`;
          const color = l.status === "APPROVED" ? "#10b981" : l.status === "PENDING" ? "#f59e0b" : "#ef4444";
          return { id: l.id, title, start: l.startDate, end: l.endDate, extendedProps: l, backgroundColor: color, borderColor: color };
        });
        setEvents(evts);
      }
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 30000); // refresh every 30s
    return () => clearInterval(t);
  }, []);

  return (
    <div>
      {loading && <div className="text-sm text-slate-500">Refreshing calendar...</div>}

      <div className="mt-3 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded" style={{ background: "#10b981" }} />
          <span className="text-sm text-slate-700">Approved</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded" style={{ background: "#f59e0b" }} />
          <span className="text-sm text-slate-700">Pending</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded" style={{ background: "#ef4444" }} />
          <span className="text-sm text-slate-700">Other</span>
        </div>
      </div>

      <div className="mt-4">
        <FullCalendar
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,dayGridWeek" }}
          events={events}
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          height={600}
          eventDisplay="block"
          eventClick={(info) => {
            try {
              const payload = info.event.extendedProps as any;
              setSelected({
                id: info.event.id,
                title: info.event.title,
                start: info.event.start?.toISOString(),
                end: info.event.end?.toISOString(),
                ...payload,
              });
            } catch (e) {
              setSelected(null);
            }
          }}
        />
      </div>

      <Dialog open={!!selected} onClose={() => setSelected(null)} title={selected ? selected.title : "Event details"} description="">
        {selected && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Employee</div>
              <div className="font-medium">{selected.userName ?? "—"}</div>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Type</div>
              <div className="font-medium">{selected.leaveType ?? "—"}</div>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Dates</div>
              <div className="font-medium">{selected.start?.slice(0, 10)} → {selected.end?.slice(0, 10)}</div>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Status</div>
              <Badge variant={selected.status === "APPROVED" ? "success" : selected.status === "PENDING" ? "warning" : "muted"}>{selected.status}</Badge>
            </div>
            {selected.totalDays && (
              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-600">Days</div>
                <div className="font-medium">{selected.totalDays}</div>
              </div>
            )}
            {selected.reason && (
              <div>
                <div className="text-sm text-slate-600">Notes</div>
                <div className="mt-1 text-sm">{selected.reason}</div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
