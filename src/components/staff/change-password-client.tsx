"use client";

import Link from "next/link";
import { useState } from "react";

export function ChangePasswordClient({ mustChangePassword }: { mustChangePassword: boolean }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirm) {
      setError("New password and confirmation do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed');
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (err: any) {
      setError(err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mustChangePassword && (
        <div className="text-sm text-yellow-700 bg-yellow-50 p-3 rounded">You are using a temporary password. Please set a new private password.</div>
      )}

      {!mustChangePassword ? (
        <div>
          <label className="block text-sm font-medium mb-1">Current password</label>
          <input value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} type="password" className="w-full border rounded p-2" required />
        </div>
      ) : (
        <div className="text-sm text-muted-foreground">You can set a new password without your current password because your account requires a password change.</div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">New password</label>
        <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" className="w-full border rounded p-2" required />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Confirm new password</label>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" className="w-full border rounded p-2" required />
      </div>

      {error && <div className="text-sm text-red-700">{error}</div>}
      {success && <div className="text-sm text-green-700">Password changed successfully.</div>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button disabled={loading} type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">
          {loading ? 'Saving...' : 'Save new password'}
        </button>
        <Link href="/staff/dashboard" className="inline-flex items-center justify-center rounded border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Back to Dashboard
        </Link>
      </div>
    </form>
  );
}
