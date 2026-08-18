import { ShieldCheck, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const kpis: { label: string; value: string; change: string; hint: string; tone: string }[] = [];

export function KpiGrid() {
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {kpis.map((item) => (
        <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="mt-2 text-2xl font-bold tracking-normal text-[#25364A] dark:text-white">{item.value}</p>
            </div>
            <div className={cn("grid h-10 w-10 place-items-center rounded-xl", item.tone === "gold" ? "bg-[#C29B4F]/15 text-[#9a7431]" : "bg-[#28394D]/10 text-[#28394D] dark:text-[#DAD4C8]")}>
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">{item.change}</span>
            <span className="text-slate-500 dark:text-slate-400">{item.hint}</span>
          </div>
        </article>
      ))}
    </section>
  );
}
