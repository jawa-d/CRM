import Link from "next/link";
import { Archive } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type RealRow = Record<string, string | number | null | undefined>;

function text(value: RealRow[string]) {
  if (value === null || value === undefined || value === "") return "-";
  return String(value);
}

export function RealDataTable({ rows, columns, hrefBase }: { rows: RealRow[]; columns: string[]; hrefBase?: string }) {
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-white/10 dark:bg-white/5">
        <Archive className="mx-auto h-10 w-10 text-[#C29B4F]" />
        <h3 className="mt-3 text-lg font-bold">No records</h3>
        <p className="mt-2 text-sm text-slate-500">Neon returned no records for this view.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-right text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 dark:bg-white/5 dark:text-slate-300">
            <tr>
              {columns.map((column) => <th key={column} className="px-4 py-3">{column}</th>)}
              {hrefBase && <th className="px-4 py-3">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/10">
            {rows.map((row, index) => (
              <tr key={String(row.id ?? index)} className="hover:bg-slate-50/80 dark:hover:bg-white/5">
                {columns.map((column) => (
                  <td key={column} className="max-w-[260px] truncate px-4 py-3 text-slate-700 dark:text-slate-200">
                    {["status", "stage", "priority"].includes(column.toLowerCase()) ? <Badge>{text(row[column])}</Badge> : text(row[column])}
                  </td>
                ))}
                {hrefBase && (
                  <td className="px-4 py-3">
                    <Link href={`${hrefBase}/${row.id}`}>
                      <Button size="sm" variant="outline">View</Button>
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
