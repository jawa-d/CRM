import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere } from "@/lib/crm/permissions";
import { assignOpportunityAction, changeOpportunityStageAction, createOpportunityAction } from "./actions";

const pageSize = 20;

export default async function Page({ searchParams }: PageProps<"/opportunities">) {
  const session = await requirePermission("opportunities.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const search = String(params.search ?? "").trim();
  const stage = String(params.stage ?? "");
  const where: Prisma.OpportunityWhereInput = {
    ...assignedOwnershipWhere(session),
    archivedAt: null,
    ...(stage ? { stage: stage as never } : {}),
    ...(search ? { OR: [
      { opportunityNumber: { contains: search, mode: "insensitive" } },
      { name: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
      { contact: { firstName: { contains: search, mode: "insensitive" } } },
      { contact: { lastName: { contains: search, mode: "insensitive" } } },
    ] } : {}),
  };
  const [opportunities, total, companies, contacts, leads, insuranceTypes, leadSources, users] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      orderBy: [{ expectedCloseDate: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        opportunityNumber: true,
        name: true,
        stage: true,
        sumInsured: true,
        expectedPremium: true,
        currency: true,
        probability: true,
        expectedCloseDate: true,
        company: { select: { name: true } },
        contact: { select: { firstName: true, lastName: true } },
        lead: { select: { leadNumber: true } },
        insuranceType: { select: { nameEn: true } },
        assignedTo: { select: { id: true, displayName: true } },
      },
    }),
    prisma.opportunity.count({ where }),
    prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true, customer: { select: { id: true } } } }),
    prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
    prisma.lead.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, leadNumber: true } }),
    prisma.insuranceType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
    prisma.leadSource.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
    prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  const canCreate = session.user.permissions?.includes("opportunities.create");
  const canEdit = session.user.permissions?.includes("opportunities.edit");
  const rows = opportunities.map((item) => ({
    id: item.id,
    number: item.opportunityNumber,
    name: item.name,
    company: item.company?.name,
    contact: item.contact ? `${item.contact.firstName} ${item.contact.lastName}` : undefined,
    lead: item.lead?.leadNumber,
    type: item.insuranceType?.nameEn,
    stage: item.stage,
    sum: item.sumInsured ? `${item.sumInsured.toString()} ${item.currency}` : undefined,
    premium: item.expectedPremium ? `${item.expectedPremium.toString()} ${item.currency}` : undefined,
    probability: `${item.probability}%`,
    close: item.expectedCloseDate?.toLocaleDateString("en-GB"),
    owner: item.assignedTo?.displayName,
  }));

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Opportunities" subtitle="Real opportunities from Neon, scoped by server-side RBAC and ownership." action={session.user.permissions?.includes("opportunities.create") ? "Add opportunity" : undefined} />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-[1fr_220px_120px]">
            <input name="search" defaultValue={search} placeholder="Search opportunities" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <select name="stage" defaultValue={stage} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">
              <option value="">All stages</option>
              {["NEW","QUALIFIED","QUOTATION","NEGOTIATION","WON","LOST","ON_HOLD"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="rounded-xl bg-[#C29B4F] px-4 font-bold text-white">Apply</button>
          </form>
        </section>
        {canCreate && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Create opportunity</h2>
            <form action={createOpportunityAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <input name="name" required placeholder="Opportunity name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="contactId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Contact</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select>
              <select name="leadId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Lead</option>{leads.map((item) => <option key={item.id} value={item.id}>{item.leadNumber}</option>)}</select>
              <select name="insuranceTypeId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Insurance type</option>{insuranceTypes.map((item) => <option key={item.id} value={item.id}>{item.nameEn}</option>)}</select>
              <select name="sourceId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Source</option>{leadSources.map((item) => <option key={item.id} value={item.id}>{item.nameEn}</option>)}</select>
              <select name="assignedToId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Assignee</option>{users.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select>
              <input name="sumInsured" placeholder="Sum insured" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="expectedPremium" placeholder="Expected premium" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="currency" defaultValue="IQD" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>IQD</option><option>USD</option></select>
              <input name="probability" type="number" min="0" max="100" defaultValue="25" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="expectedCloseDate" type="date" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <textarea name="description" placeholder="Description" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <Button variant="gold" className="md:col-span-3 xl:col-span-4">Create opportunity</Button>
            </form>
          </section>
        )}
        <RealDataTable rows={rows} columns={["number","name","company","contact","lead","type","stage","sum","premium","probability","close","owner"]} hrefBase="/opportunities" />
        {canEdit && opportunities.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Stage and assignment updates</h2>
            <div className="mt-4 grid gap-3">
              {opportunities.map((item) => (
                <div key={item.id} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5 lg:grid-cols-[1fr_auto_auto]">
                  <p className="font-semibold">{item.opportunityNumber} · {item.name}</p>
                  <form action={changeOpportunityStageAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={item.id} />
                    <select name="stage" defaultValue={item.stage} className="h-9 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]">{["NEW","QUALIFIED","QUOTATION","NEGOTIATION","WON","LOST","ON_HOLD"].map((stageItem) => <option key={stageItem}>{stageItem}</option>)}</select>
                    <input name="lostReason" placeholder="Lost reason" className="h-9 w-32 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]" />
                    <Button size="sm" variant="outline">Save stage</Button>
                  </form>
                  <form action={assignOpportunityAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={item.id} />
                    <select name="assignedToId" defaultValue={item.assignedTo?.id ?? ""} className="h-9 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]">{users.map((user) => <option key={user.id} value={user.id}>{user.displayName}</option>)}</select>
                    <Button size="sm" variant="outline">Assign</Button>
                  </form>
                </div>
              ))}
            </div>
          </section>
        )}
        <p className="text-sm text-slate-500">{total} records</p>
      </div>
    </AppShell>
  );
}
