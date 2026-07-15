"use client";

export default function StatusBadge({ status }: { status: string }) {
  const s = status?.toUpperCase() || '';
  const base = 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium';
  if (s === 'PENDING' || s === 'REQUESTED' || s === 'SUBMITTED') return <span className={`${base} bg-yellow-100 text-yellow-800`}>{status}</span>;
  if (s === 'APPROVED' || s === 'SCHEDULED') return <span className={`${base} bg-green-100 text-green-800`}>{status}</span>;
  if (s === 'REJECTED' || s === 'CANCELLED') return <span className={`${base} bg-rose-100 text-rose-800`}>{status}</span>;
  return <span className={`${base} bg-gray-100 text-gray-800`}>{status}</span>;
}
