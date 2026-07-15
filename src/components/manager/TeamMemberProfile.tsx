"use client";

import React, { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

type ProfileData = {
  id: string;
  employeeId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  position?: string | null;
  departmentName?: string | null;
  profilePhoto?: string | null;
  joinDate?: string | null;
  basicSalary?: number | null;
  employmentType?: string | null;
  status?: string | null;
};

export default function TeamMemberProfile({ id, open, onClose }: { id?: string | null; open: boolean; onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ProfileData | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!id || !open) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/users/${id}`);
        const payload = await res.json();
        if (!res.ok) throw new Error(payload?.error || payload?.message || 'Failed to load');
        if (!mounted) return;
        setData(payload.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [id, open]);

  return (
    <Dialog open={open} onClose={onClose} title={data?.name ?? 'Employee profile'} size="lg">
      {loading ? (
        <div className="py-6 text-center">Loading...</div>
      ) : error ? (
        <div className="py-6 text-center text-destructive">{error}</div>
      ) : data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="col-span-1 flex items-center">
            <div className="h-20 w-20 overflow-hidden rounded-full bg-muted/20 flex items-center justify-center">
              {data.profilePhoto ? <img src={data.profilePhoto} alt="avatar" className="h-full w-full object-cover" /> : <div className="text-sm text-muted-foreground">No photo</div>}
            </div>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">Employee ID</p>
            <p className="text-lg font-semibold">{data.employeeId}</p>
            <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Email</p>
                <p>{data.email ?? 'Not provided'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Phone</p>
                <p>{data.phone ?? 'Not provided'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Position</p>
                <p>{data.position ?? 'Not assigned'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Department</p>
                <p>{data.departmentName ?? 'Unassigned'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Join Date</p>
                <p>{data.joinDate ? formatDate(data.joinDate) : 'N/A'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p>{data.status ?? 'N/A'}</p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <Button onClick={onClose}>Close</Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="py-6 text-center text-muted-foreground">No data</div>
      )}
    </Dialog>
  );
}
