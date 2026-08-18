import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { employeeOwnershipWhere } from "@/lib/crm/permissions";
import { createVisitAction } from "./actions";

export default async function Page() {
  const session = await requirePermission("visits.view");
  const [visits, companies, contacts, opportunities, users] = await Promise.all([
  prisma.visit.findMany({
    where: employeeOwnershipWhere(session),
    orderBy: { visitDate: "desc" },
    take: 50,
    select: {
      id: true,
      visitNumber: true,
      visitDate: true,
      startTime: true,
      purpose: true,
      discussion: true,
      customerRequirements: true,
      result: true,
      nextAction: true,
      nextFollowUpAt: true,
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      opportunity: { select: { name: true } },
      employee: { select: { displayName: true } },
    },
  }),
  prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
  prisma.opportunity.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, opportunityNumber: true, name: true } }),
  prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  const rows = visits.map((item) => ({
    id: item.id,
    number: item.visitNumber,
    company: item.company?.name,
    contact: item.contact ? `${item.contact.firstName} ${item.contact.lastName}` : undefined,
    opportunity: item.opportunity?.name,
    employee: item.employee?.displayName,
    date: item.visitDate.toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad" }),
    start: item.startTime?.toLocaleTimeString("en-GB", { timeZone: "Asia/Baghdad" }),
    purpose: item.purpose,
    result: item.result,
    nextAction: item.nextAction,
    nextFollowUp: item.nextFollowUpAt?.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }),
  }));
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Visits" subtitle="Real company visit records from Neon, scoped by employee ownership for sales employees." action={session.user.permissions?.includes("visits.create") ? "Add visit" : undefined} />
        {session.user.permissions?.includes("visits.create") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Create visit</h2>
            <form action={createVisitAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="contactId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Contact</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select>
              <select name="opportunityId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Opportunity</option>{opportunities.map((item) => <option key={item.id} value={item.id}>{item.opportunityNumber} · {item.name}</option>)}</select>
              <select name="employeeId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Employee</option>{users.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select>
              <input name="visitDate" required type="datetime-local" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="purpose" required placeholder="Purpose" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="result" placeholder="Result" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="nextFollowUpAt" type="datetime-local" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <textarea name="discussion" placeholder="Discussion" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <textarea name="customerRequirements" placeholder="Customer requirements" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <textarea name="nextAction" placeholder="Next action" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <Button variant="gold" className="md:col-span-3 xl:col-span-4">Create visit</Button>
            </form>
          </section>
        )}
        <RealDataTable rows={rows} columns={["number","company","contact","opportunity","employee","date","start","purpose","result","nextAction","nextFollowUp"]} hrefBase="/visits" />
      </div>
    </AppShell>
  );
}
