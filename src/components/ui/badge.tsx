import { cn } from "@/lib/utils";
import { type ReactNode } from "react";

const toneMap: Record<string, string> = {
  "New Lead": "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  Contacted: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200",
  Qualified: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200",
  Quotation: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200",
  Negotiation: "bg-[#C29B4F]/15 text-[#7a5c20] dark:text-[#f0d99e]",
  Won: "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-200",
  Lost: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200",
};

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  const label = String(children ?? "");
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", toneMap[label] ?? "bg-slate-100 text-slate-700", className)}>
      {children}
    </span>
  );
}
