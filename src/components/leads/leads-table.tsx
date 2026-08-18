"use client";

import { ChevronLeft, ChevronRight, Eye, Filter, MoreHorizontal, Search, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";

const leads: Record<string, string | number>[] = [];

export function LeadsTable() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-white/10 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-bold text-[#25364A] dark:text-white">العملاء المحتملون</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">جدول بيانات احترافي مع بحث وفلاتر وفرز</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex h-10 min-w-56 items-center gap-2 rounded-xl border border-slate-200 px-3 dark:border-white/10">
            <Search className="h-4 w-4 text-slate-400" />
            <input className="w-full bg-transparent text-sm outline-none" placeholder="بحث" />
          </div>
          <Button variant="outline" size="sm"><Filter className="h-4 w-4" /> Filters</Button>
          <Button variant="outline" size="sm"><SlidersHorizontal className="h-4 w-4" /> Columns</Button>
        </div>
      </div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[1080px] border-separate border-spacing-y-2 text-right text-sm">
          <thead className="text-xs text-slate-500">
            <tr>
              {["Lead", "Company", "Phone", "Insurance Type", "Source", "Assigned To", "Estimated Value", "Status", "Next Follow-up", "Actions"].map((head) => <th key={head} className="px-3 py-2 font-semibold">{head}</th>)}
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.phone} className="bg-slate-50 dark:bg-white/5">
                <td className="rounded-r-xl px-3 py-3 font-semibold">{lead.lead}</td>
                <td className="px-3 py-3">{lead.company}</td>
                <td className="px-3 py-3" dir="ltr">{lead.phone}</td>
                <td className="px-3 py-3">{lead.type}</td>
                <td className="px-3 py-3">{lead.source}</td>
                <td className="px-3 py-3">{lead.owner}</td>
                <td className="px-3 py-3 font-semibold">{formatCurrency(Number(lead.value ?? 0))}</td>
                <td className="px-3 py-3"><Badge>{lead.status}</Badge></td>
                <td className="px-3 py-3">{lead.next}</td>
                <td className="rounded-l-xl px-3 py-3"><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 lg:hidden">
        {leads.map((lead) => (
          <article key={lead.phone} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{lead.company}</p>
                <p className="text-sm text-slate-500">{lead.lead} · {lead.type}</p>
              </div>
              <Badge>{lead.status}</Badge>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <span>{lead.owner}</span>
              <span className="text-left font-semibold">{formatCurrency(Number(lead.value ?? 0))}</span>
              <span dir="ltr">{lead.phone}</span>
              <span className="text-left">{lead.next}</span>
            </div>
            <Button className="mt-4 w-full" variant="outline" size="sm"><Eye className="h-4 w-4" /> فتح الملف</Button>
          </article>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-white/10">
        <span>Page 1 of 4</span>
        <div className="flex gap-2"><Button variant="outline" size="icon"><ChevronRight className="h-4 w-4" /></Button><Button variant="outline" size="icon"><ChevronLeft className="h-4 w-4" /></Button></div>
      </div>
    </section>
  );
}
