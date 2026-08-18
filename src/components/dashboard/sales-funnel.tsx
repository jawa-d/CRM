const funnel: readonly (readonly [string, number])[] = [];

export function SalesFunnel() {
  const max = Math.max(1, funnel[0]?.[1] ?? 0);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="font-bold text-[#25364A] dark:text-white">Sales Funnel</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">مسار الفرص التأمينية</p>
        </div>
        <span className="rounded-full bg-[#C29B4F]/15 px-3 py-1 text-xs font-semibold text-[#7b5e25] dark:text-[#f0d99e]">No fallback data</span>
      </div>
      <div className="space-y-3">
        {funnel.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[96px_1fr_48px] items-center gap-3 text-sm">
            <span className="text-slate-600 dark:text-slate-300">{label}</span>
            <div className="h-10 overflow-hidden rounded-xl bg-slate-100 dark:bg-white/10">
              <div className="flex h-full items-center justify-end rounded-xl bg-[#28394D] px-3 text-xs font-semibold text-white" style={{ width: `${Math.max(18, (value / max) * 100)}%` }}>
                {value}
              </div>
            </div>
            <span className="text-left font-bold text-[#25364A] dark:text-white">{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
