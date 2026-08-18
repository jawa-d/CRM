import { AppShell } from "@/components/layout/app-shell";
import { ChartBars, PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere, customerScopedWhere, leadOwnershipWhere } from "@/lib/crm/permissions";

export default async function Page() {
  const session = await requirePermission("reports.view");
  const leadScope = leadOwnershipWhere(session);
  const opportunityScope = assignedOwnershipWhere(session);
  const relatedScope = customerScopedWhere(session);
  const [leadStages, leadSources, opportunityStages, quotationStatuses, followUpStatuses, visitsByCompany, employeeTasks] = await Promise.all([
    prisma.lead.groupBy({ by: ["stage"], where: leadScope, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["sourceId"], where: leadScope, _count: { _all: true } }),
    prisma.opportunity.groupBy({ by: ["stage"], where: opportunityScope, _count: { _all: true }, _sum: { expectedPremium: true } }),
    prisma.quotation.groupBy({ by: ["status"], where: relatedScope, _count: { _all: true }, _sum: { finalPremium: true } }),
    prisma.followUp.groupBy({ by: ["status"], where: assignedOwnershipWhere(session), _count: { _all: true } }),
    prisma.visit.groupBy({ by: ["companyId"], where: session.user.roles?.includes("SALES_EMPLOYEE") ? { employeeId: session.user.id } : {}, _count: { _all: true } }),
    prisma.task.groupBy({ by: ["assignedToId"], where: session.user.roles?.includes("SALES_EMPLOYEE") ? { OR: [{ assignedToId: session.user.id }, { createdById: session.user.id }] } : {}, _count: { _all: true } }),
  ]);
  const [sources, companies, users] = await Promise.all([
    prisma.leadSource.findMany({ select: { id: true, nameEn: true } }),
    prisma.company.findMany({ select: { id: true, name: true } }),
    prisma.user.findMany({ select: { id: true, displayName: true } }),
  ]);
  const sourceName = new Map(sources.map((item) => [item.id, item.nameEn]));
  const companyName = new Map(companies.map((item) => [item.id, item.name]));
  const userName = new Map(users.map((item) => [item.id, item.displayName]));

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Reports" subtitle="Real Neon aggregations for CRM reporting. Export is deferred until authorized export handlers are implemented." />
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartBars title="Lead Conversion" data={leadStages.map((item) => ({ name: item.stage, value: item._count._all }))} />
          <ChartBars title="Lead Sources" data={leadSources.map((item) => ({ name: sourceName.get(item.sourceId ?? "") ?? "Unassigned", value: item._count._all }))} />
          <ChartBars title="Opportunity Performance" data={opportunityStages.map((item) => ({ name: item.stage, value: item._count._all }))} />
          <ChartBars title="Quotation Performance" data={quotationStatuses.map((item) => ({ name: item.status, value: item._count._all }))} />
          <ChartBars title="Follow-up Performance" data={followUpStatuses.map((item) => ({ name: item.status, value: item._count._all }))} />
          <ChartBars title="Company Visits" data={visitsByCompany.map((item) => ({ name: companyName.get(item.companyId ?? "") ?? "Unassigned", value: item._count._all }))} />
        </div>
        <RealDataTable
          rows={opportunityStages.map((item) => ({ stage: item.stage, count: item._count._all, expectedPremium: item._sum.expectedPremium?.toString() ?? "0" }))}
          columns={["stage","count","expectedPremium"]}
        />
        <RealDataTable
          rows={quotationStatuses.map((item) => ({ status: item.status, count: item._count._all, finalPremium: item._sum.finalPremium?.toString() ?? "0" }))}
          columns={["status","count","finalPremium"]}
        />
        <RealDataTable
          rows={employeeTasks.map((item) => ({ employee: userName.get(item.assignedToId ?? "") ?? "Unassigned", tasks: item._count._all }))}
          columns={["employee","tasks"]}
        />
      </div>
    </AppShell>
  );
}
