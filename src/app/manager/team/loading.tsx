export default function ManagerTeamLoading() {
  return (
    <div className="space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="h-6 w-48 rounded-full bg-slate-200" />
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="h-20 rounded-3xl bg-slate-200" />
          <div className="h-20 rounded-3xl bg-slate-200" />
          <div className="h-20 rounded-3xl bg-slate-200" />
        </div>
      </div>
      <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="h-6 w-56 rounded-full bg-slate-200" />
        <div className="mt-6 space-y-3">
          <div className="h-12 rounded-3xl bg-slate-200" />
          <div className="h-12 rounded-3xl bg-slate-200" />
          <div className="h-12 rounded-3xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
