import React from "react";

interface SalaryDetailBoxProps {
  message: string;
}

function parseSalaryMessage(message: string) {
  const lines = message.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const result: { [k: string]: string } = {};
  let inBonus = false;
  const bonus: { [k: string]: string } = {};

  for (const line of lines) {
    if (/^Salary Preview/i.test(line) || /^Your salary details/i.test(line)) continue;
    if (line.startsWith("--- Annual Bonus ---")) { inBonus = true; continue; }

    const idx = line.indexOf(":");
    if (idx >= 0) {
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (inBonus) bonus[key] = value;
      else result[key] = value;
    }
  }

  return { main: result, bonus };
}

export function SalaryDetailBox({ message }: SalaryDetailBoxProps) {
  const parsed = parseSalaryMessage(message);
  const main = parsed.main;
  const bonus = parsed.bonus;

  const order = [
    'Basic Salary',
    'Attendance Bonus',
    'Annual Bonus',
    'Unleave Bonus',
    'Overtime Bonus',
    'Leave Fund Deduction',
    'LATE FINE',
    'SSB Deduction',
    'Income Tax',
    'Total Salary',
  ];

  const formatCurrency = (v: string) => {
    const n = Number(v.replace(/[^0-9.-]+/g, ''));
    if (!Number.isFinite(n)) return v;
    return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const entries = [] as Array<[string, string]>;
  for (const k of order) {
    if (main[k]) entries.push([k, main[k]]);
  }
  for (const [k, v] of Object.entries(main)) {
    if (!order.includes(k)) entries.push([k, v]);
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Salary Breakdown</h3>
          <p className="text-sm text-slate-500">Clean summary of every component in this payout.</p>
        </div>
        <div className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">Detailed view</div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {entries.map(([k, v]) => (
          <div key={k} className="rounded-3xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">{k}</div>
            <div className={`mt-3 ${k === 'Total Salary' ? 'text-xl font-semibold text-slate-900' : 'text-base font-medium text-slate-800'}`}>
              {formatCurrency(v)}
            </div>
          </div>
        ))}
      </div>

      {Object.keys(bonus).length > 0 && (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-semibold text-slate-900">Annual Bonus details</div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {Object.entries(bonus).map(([k, v]) => (
              <div key={k} className="flex justify-between rounded-2xl bg-slate-50 px-4 py-3">
                <span className="text-slate-600">{k}</span>
                <span className="font-medium text-slate-900">{formatCurrency(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default SalaryDetailBox;
