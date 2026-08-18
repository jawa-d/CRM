import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { customerScopedWhere } from "@/lib/crm/permissions";
import { changeQuotationStatusAction, createQuotationAction } from "./actions";

export default async function Page({ searchParams }: PageProps<"/quotations">) {
  const session = await requirePermission("quotations.view");
  const params = await searchParams;
  const search = String(params.search ?? "").trim();
  const status = String(params.status ?? "");
  const where: Prisma.QuotationWhereInput = {
    ...customerScopedWhere(session),
    archivedAt: null,
    ...(status ? { status: status as never } : {}),
    ...(search ? { OR: [
      { quotationNumber: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
      { opportunity: { name: { contains: search, mode: "insensitive" } } },
    ] } : {}),
  };
  const [quotations, companies, contacts, leads, opportunities, insuranceTypes] = await Promise.all([
  prisma.quotation.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      quotationNumber: true,
      customerType: true,
      sumInsured: true,
      currency: true,
      basePremium: true,
      discountType: true,
      discountValue: true,
      discountAmount: true,
      finalPremium: true,
      status: true,
      validUntil: true,
      createdAt: true,
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      opportunity: { select: { name: true } },
      insuranceType: { select: { nameEn: true } },
      createdBy: { select: { displayName: true } },
    },
  }),
  prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
  prisma.lead.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, leadNumber: true } }),
  prisma.opportunity.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, opportunityNumber: true, name: true } }),
  prisma.insuranceType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
  ]);
  const rows = quotations.map((item) => ({
    id: item.id,
    number: item.quotationNumber,
    customer: item.company?.name ?? item.customerType,
    contact: item.contact ? `${item.contact.firstName} ${item.contact.lastName}` : undefined,
    opportunity: item.opportunity?.name,
    type: item.insuranceType?.nameEn,
    sum: item.sumInsured ? `${item.sumInsured.toString()} ${item.currency}` : undefined,
    premium: `${item.basePremium.toString()} ${item.currency}`,
    discount: item.discountType === "NONE" ? "NONE" : `${item.discountValue?.toString() ?? "0"} ${item.discountType}`,
    discountAmount: item.discountAmount ? `${item.discountAmount.toString()} ${item.currency}` : undefined,
    final: `${item.finalPremium.toString()} ${item.currency}`,
    status: item.validUntil && item.validUntil < new Date() && !["ACCEPTED","REJECTED","CANCELLED"].includes(item.status) ? "EXPIRED" : item.status,
    valid: item.validUntil?.toLocaleDateString("en-GB"),
    by: item.createdBy?.displayName,
  }));
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Quotations" subtitle="Real quotation records from Neon. Expired status is derived from validUntil for display." action={session.user.permissions?.includes("quotations.create") ? "Create quotation" : undefined} />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-[1fr_220px_120px]">
            <input name="search" defaultValue={search} placeholder="Search quotations" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <select name="status" defaultValue={status} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">
              <option value="">All statuses</option>
              {["DRAFT","PENDING_APPROVAL","APPROVED","SENT","UNDER_REVIEW","ACCEPTED","REJECTED","EXPIRED","CANCELLED"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="rounded-xl bg-[#C29B4F] px-4 font-bold text-white">Apply</button>
          </form>
        </section>
        {session.user.permissions?.includes("quotations.create") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Create quotation</h2>
            <form action={createQuotationAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <select name="customerType" defaultValue="COMPANY" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>COMPANY</option><option>INDIVIDUAL</option></select>
              <select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="contactId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Contact</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select>
              <select name="leadId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Lead</option>{leads.map((item) => <option key={item.id} value={item.id}>{item.leadNumber}</option>)}</select>
              <select name="opportunityId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Opportunity</option>{opportunities.map((item) => <option key={item.id} value={item.id}>{item.opportunityNumber} · {item.name}</option>)}</select>
              <select name="insuranceTypeId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Insurance type</option>{insuranceTypes.map((item) => <option key={item.id} value={item.id}>{item.nameEn}</option>)}</select>
              <input name="sumInsured" placeholder="Sum insured" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="currency" defaultValue="IQD" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>IQD</option><option>USD</option></select>
              <input name="basePremium" required placeholder="Base premium" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="discountType" defaultValue="NONE" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>NONE</option><option>PERCENTAGE</option><option>FIXED</option></select>
              <input name="discountValue" placeholder="Discount value" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="validFrom" type="date" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="validUntil" type="date" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <textarea name="terms" placeholder="Terms" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <Button variant="gold" className="md:col-span-3 xl:col-span-4">Create draft</Button>
            </form>
          </section>
        )}
        <RealDataTable rows={rows} columns={["number","customer","contact","opportunity","type","sum","premium","discount","discountAmount","final","status","valid","by"]} hrefBase="/quotations" />
        {session.user.permissions?.includes("quotations.edit") && quotations.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Quotation workflow</h2>
            <div className="mt-4 grid gap-3">
              {quotations.map((item) => (
                <form key={item.id} action={changeQuotationStatusAction} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <input type="hidden" name="id" value={item.id} />
                  <span className="min-w-64 flex-1 font-semibold">{item.quotationNumber} · {item.status}</span>
                  <select name="status" defaultValue={item.status} className="h-9 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]">{["PENDING_APPROVAL","APPROVED","SENT","UNDER_REVIEW","ACCEPTED","REJECTED","CANCELLED"].map((statusItem) => <option key={statusItem}>{statusItem}</option>)}</select>
                  <Button size="sm" variant="outline">Update status</Button>
                </form>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
