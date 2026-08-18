import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const followups: Record<string, string | number>[] = [];

export function TodayFollowups() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold text-[#25364A] dark:text-white">متابعات اليوم</h2>
        <Button variant="outline" size="sm">عرض الكل</Button>
      </div>
      <div className="space-y-3">
        {followups.map((item) => (
          <article key={item.company} className={cn("grid gap-3 rounded-xl border p-4 md:grid-cols-[1fr_auto_auto]", item.status === "متأخرة" ? "border-[#C29B4F]/40 bg-[#C29B4F]/8" : "border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-white/5")}>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">{item.company}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">{item.type} · {item.owner}</p>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-white px-3 py-1 font-semibold text-[#25364A] shadow-sm dark:bg-white/10 dark:text-white">{item.time}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600 dark:bg-white/10 dark:text-slate-200">{item.priority}</span>
              <span className="rounded-full bg-[#28394D]/10 px-3 py-1 text-[#28394D] dark:text-[#DAD4C8]">{item.status}</span>
            </div>
            <Button variant="primary" size="sm"><PhoneCall className="h-4 w-4" /> إجراء</Button>
          </article>
        ))}
      </div>
    </section>
  );
}
