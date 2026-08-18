import { Download, Filter, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

const tabs = ["All", "New", "Contacted", "Qualified", "Quotation", "Negotiation", "Won", "Lost"];
const pipeline: { stage: string; items: Record<string, string | number>[] }[] = tabs.slice(1).map((stage) => ({ stage, items: [] }));

export function LeadsWorkspace() {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#25364A] dark:text-white">العملاء المحتملون</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">إدارة الجدول ومسار المبيعات من مكان واحد</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="gold"><Plus className="h-4 w-4" /> إضافة عميل محتمل</Button>
          <Button variant="outline"><Filter className="h-4 w-4" /> Filters</Button>
          <Button variant="outline"><Download className="h-4 w-4" /> Export</Button>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab, index) => (
          <button key={tab} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${index === 0 ? "bg-[#28394D] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200"}`}>{tab}</button>
        ))}
      </div>
      <div className="grid gap-3 rounded-2xl border border-slate-100 bg-[#FAFAFA] p-4 dark:border-white/10 dark:bg-white/5 md:grid-cols-3 xl:grid-cols-6">
        {["Insurance type", "Source", "Assigned employee", "Status", "Date", "Estimated value"].map((filter) => (
          <label key={filter} className="space-y-1 text-xs font-semibold text-slate-500">
            {filter}
            <select className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#C29B4F] dark:border-white/10 dark:bg-[#172233] dark:text-slate-100">
              <option>All</option>
            </select>
          </label>
        ))}
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-[#25364A] dark:text-white">Kanban Pipeline</h3>
          <div className="rounded-full bg-[#C29B4F]/15 px-3 py-1 text-xs font-semibold text-[#7b5e25] dark:text-[#f0d99e]">Table View | Kanban View</div>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {pipeline.map((column) => (
            <div key={column.stage} className="w-72 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="font-semibold">{column.stage}</h4>
                <span className="rounded-full bg-white px-2 py-1 text-xs font-bold text-slate-500 dark:bg-white/10">{column.items.length}</span>
              </div>
              <div className="space-y-3">
                {column.items.map((lead) => (
                  <article key={`${column.stage}-${lead.phone}`} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#172233]">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold">{lead.company}</p>
                      <Badge>{lead.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{lead.lead} · {lead.type}</p>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span>{lead.owner}</span>
                      <strong>{formatCurrency(Number(lead.value ?? 0))}</strong>
                    </div>
                    <p className="mt-2 text-xs text-[#7b5e25]">Next: {lead.next}</p>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
