import { AppShell } from "@/components/layout/app-shell";
import { ChartBars, PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere, customerScopedWhere, leadOwnershipWhere } from "@/lib/crm/permissions";

export default async function Page() {
  const session = await requirePermission("dashboard.view");
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const leadScope = leadOwnershipWhere(session);
  const opportunityScope = assignedOwnershipWhere(session);
  const relatedScope = customerScopedWhere(session);
  const [totalLeads, contacted, quotations, negotiation, won, pipeline, todayFollowUps, funnel, insuranceTypes, topOps] = await Promise.all([
    prisma.lead.count({ where: { ...leadScope, createdAt: { gte: start, lt: nextMonth } } }),
    prisma.lead.count({ where: { ...leadScope, stage: "CONTACTED", createdAt: { gte: start, lt: nextMonth } } }),
    prisma.quotation.count({ where: { ...relatedScope, createdAt: { gte: start, lt: nextMonth } } }),
    prisma.opportunity.count({ where: { ...opportunityScope, stage: "NEGOTIATION" } }),
    prisma.opportunity.count({ where: { ...opportunityScope, stage: "WON", wonAt: { gte: start, lt: nextMonth } } }),
    prisma.opportunity.aggregate({ where: { ...opportunityScope, stage: { in: ["NEW","QUALIFIED","QUOTATION","NEGOTIATION","ON_HOLD"] } }, _sum: { expectedPremium: true } }),
    prisma.followUp.findMany({ where: { ...assignedOwnershipWhere(session), scheduledAt: { gte: new Date(now.toDateString()), lt: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) } }, take: 5, orderBy: { scheduledAt: "asc" }, select: { subject: true, scheduledAt: true, company: { select: { name: true } }, assignedTo: { select: { displayName: true } } } }),
    prisma.lead.groupBy({ by: ["stage"], where: leadScope, _count: { _all: true } }),
    prisma.opportunity.groupBy({ by: ["insuranceTypeId"], where: opportunityScope, _count: { _all: true } }),
    prisma.opportunity.findMany({ where: { ...opportunityScope, stage: { in: ["NEW","QUALIFIED","QUOTATION","NEGOTIATION","ON_HOLD"] } }, orderBy: [{ expectedPremium: "desc" }, { probability: "desc" }, { expectedCloseDate: "asc" }], take: 5, select: { id: true, opportunityNumber: true, name: true, expectedPremium: true, currency: true, probability: true, company: { select: { name: true } }, insuranceType: { select: { nameEn: true } } } }),
  ]);
  const insuranceTypeNames = await prisma.insuranceType.findMany({ select: { id: true, nameEn: true } });
  const nameById = new Map(insuranceTypeNames.map((item) => [item.id, item.nameEn]));
  const conversionRate = totalLeads ? `${((won / totalLeads) * 100).toFixed(1)}%` : "0%";
  const kpis = [
    ["Total Leads", totalLeads],
    ["Contacted", contacted],
    ["Quotations", quotations],
    ["Negotiation", negotiation],
    ["Won", won],
    ["Conversion Rate", conversionRate],
    ["Pipeline Value", `${pipeline._sum.expectedPremium?.toString() ?? "0"} IQD`],
    ["Today Follow-ups", todayFollowUps.length],
  ];
  const funnelData = ["NEW","CONTACTED","QUALIFIED","QUOTATION","NEGOTIATION","WON"].map((stage) => ({ name: stage, value: funnel.find((item) => item.stage === stage)?._count._all ?? 0 }));
  const insuranceData = insuranceTypes.map((item) => ({ name: nameById.get(item.insuranceTypeId ?? "") ?? "Unassigned", value: item._count._all }));

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Dashboard" subtitle="Current-month dashboard metrics calculated from Neon and scoped by RBAC ownership." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map(([label, value]) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">{label}</p>
              <b className="mt-3 block text-2xl text-[#25364A] dark:text-white">{value}</b>
              <p className="mt-2 text-xs text-slate-400">Current month or active pipeline</p>
            </article>
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartBars title="Sales Funnel" data={funnelData} />
          <ChartBars title="Opportunities by Insurance Type" data={insuranceData} />
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
            <h2 className="mb-4 text-lg font-bold">Today Follow-ups</h2>
            {todayFollowUps.length === 0 ? <p className="text-sm text-slate-500">No follow-ups today.</p> : todayFollowUps.map((item) => <div key={`${item.subject}-${item.scheduledAt.toISOString()}`} className="mb-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5"><b>{item.company?.name ?? item.subject}</b><p className="text-sm text-slate-500">{item.scheduledAt.toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad" })} · {item.assignedTo?.displayName ?? "-"}</p></div>)}
          </section>
          <section className="xl:col-span-2">
            <RealDataTable rows={topOps.map((item) => ({ id: item.id, number: item.opportunityNumber, name: item.name, company: item.company?.name, type: item.insuranceType?.nameEn, premium: item.expectedPremium ? `${item.expectedPremium.toString()} ${item.currency}` : undefined, probability: `${item.probability}%` }))} columns={["number","name","company","type","premium","probability"]} hrefBase="/opportunities" />
          </section>
        </div>
      </div>
    </AppShell>
  );
}
