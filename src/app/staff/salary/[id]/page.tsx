import React from 'react';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SalaryDetailBox from '@/components/staff/salary-detail-box';

export default async function SalaryRecordPage({ params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.email) return <div className="min-h-screen p-8 bg-slate-50">Please sign in</div>;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return <div className="min-h-screen p-8 bg-slate-50">Unauthorized</div>;

  const id = params.id;
  const rec = await prisma.salaryRecord.findUnique({ where: { id } });
  if (!rec || rec.userId !== user.id) return <div className="min-h-screen p-8 bg-slate-50">Not found</div>;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/staff/notifications"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <div className="rounded-3xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:text-right">
            <p className="text-sm text-slate-500">Salary record created</p>
            <p className="text-base font-semibold text-slate-900">{new Date(rec.createdAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-700">Salary Details</p>
                <h1 className="mt-3 text-2xl font-semibold text-slate-900">Salary details for {new Date(rec.createdAt).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</h1>
              </div>
              <div className="rounded-3xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm">
                <span className="text-slate-500 block text-xs uppercase">Net pay</span>
                <span className="mt-1 block text-xl text-slate-900">{rec.totalSalary.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Basic salary</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{rec.basicSalary.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Attendance bonus</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{(rec.bonus ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Overtime bonus</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{(rec.overtimeBonus ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Leave fund deduction</p>
                <p className="mt-3 text-2xl font-semibold text-slate-900">{rec.note ? '' : '—'}</p>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-50 p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Final payment summary</p>
                  <p className="mt-1 text-sm text-slate-500">All amounts are calculated from the salary record details.</p>
                </div>
                <div className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow">{rec.totalSalary.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            {rec.note && rec.note.includes('Basic Salary:') ? (
              <SalaryDetailBox message={rec.note} />
            ) : (
              <div className="space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">Salary note</p>
                  <p className="mt-3 text-sm leading-7 text-slate-700">{rec.note ?? 'No additional salary breakdown available.'}</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
