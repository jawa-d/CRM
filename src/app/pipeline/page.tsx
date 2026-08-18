import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere } from "@/lib/crm/permissions";
import { changeOpportunityStageAction } from "@/app/opportunities/actions";

const stages = ["NEW", "QUALIFIED", "QUOTATION", "NEGOTIATION", "WON", "LOST", "ON_HOLD"] as const;

export default async function Page() {
  const session = await requirePermission("opportunities.view");
  const opportunities = await prisma.opportunity.findMany({
    where: { ...assignedOwnershipWhere(session), archivedAt: null },
    orderBy: [{ stage: "asc" }, { expectedCloseDate: "asc" }],
    select: {
      id: true,
      opportunityNumber: true,
      name: true,
      stage: true,
      expectedPremium: true,
      currency: true,
      probability: true,
      expectedCloseDate: true,
      company: { select: { name: true } },
      insuranceType: { select: { nameEn: true } },
      assignedTo: { select: { displayName: true } },
    },
  });

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Pipeline" subtitle="Real opportunity pipeline from Neon. Stage changes are not mocked; use opportunity workflow actions when enabled." />
        <div className="flex gap-3 overflow-x-auto pb-3">
          {stages.map((stage) => {
            const items = opportunities.filter((item) => item.stage === stage);
            return (
              <section key={stage} className="w-80 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold">{stage}</h3>
                  <span className="rounded-full bg-white px-2 py-1 text-xs font-bold dark:bg-white/10">{items.length}</span>
                </div>
                <div className="space-y-3">
                  {items.length === 0 ? <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-white/10">No opportunities</p> : items.map((item) => (
                    <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#172233]">
                      <p className="font-bold text-[#25364A] dark:text-white">{item.company?.name ?? "Unlinked customer"}</p>
                      <p className="mt-1 text-sm text-slate-500">{item.name}</p>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <Badge>{item.insuranceType?.nameEn ?? "No type"}</Badge>
                        <b>{item.expectedPremium ? `${item.expectedPremium.toString()} ${item.currency}` : "-"}</b>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                        <span>{item.opportunityNumber}</span>
                        <span>{item.probability}%</span>
                        <span>{item.assignedTo?.displayName ?? "-"}</span>
                        <span>{item.expectedCloseDate?.toLocaleDateString("en-GB") ?? "-"}</span>
                      </div>
                      <Link href={`/opportunities/${item.id}`} className="mt-3 block text-xs font-bold text-[#9a7431]">View opportunity</Link>
                      {session.user.permissions?.includes("opportunities.edit") && (
                        <form action={changeOpportunityStageAction} className="mt-3 flex gap-2">
                          <input type="hidden" name="id" value={item.id} />
                          <select name="stage" defaultValue={item.stage} className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-white/10 dark:bg-[#172233]">{stages.map((stageItem) => <option key={stageItem}>{stageItem}</option>)}</select>
                          <Button size="sm" variant="outline">Move</Button>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
