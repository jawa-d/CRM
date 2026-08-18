import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { createNoteAction } from "@/app/notes/actions";
import { updateQuotationAction } from "@/app/quotations/actions";

export default async function Page({ params }: PageProps<"/quotations/[id]">) {
  const session = await requirePermission("quotations.view");
  const { id } = await params;
  const [quotation, companies, contacts, leads, opportunities, insuranceTypes] = await Promise.all([prisma.quotation.findUnique({
    where: { id },
    include: {
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      lead: { select: { leadNumber: true, assignedToId: true } },
      opportunity: { select: { name: true, assignedToId: true } },
      insuranceType: { select: { nameEn: true } },
      createdBy: { select: { displayName: true } },
      approvedBy: { select: { displayName: true } },
      notesList: { select: { content: true, createdAt: true, createdBy: { select: { displayName: true } } } },
      activities: { orderBy: { createdAt: "desc" }, take: 20, select: { title: true, description: true, createdAt: true, user: { select: { displayName: true } } } },
    },
  }),
  prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
  prisma.lead.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, leadNumber: true } }),
  prisma.opportunity.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, opportunityNumber: true, name: true } }),
  prisma.insuranceType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
  ]);
  if (!quotation) notFound();
  if (session.user.roles?.includes("SALES_EMPLOYEE") && quotation.lead?.assignedToId !== session.user.id && quotation.opportunity?.assignedToId !== session.user.id) redirect("/403");
  const displayStatus = quotation.validUntil && quotation.validUntil < new Date() && !["ACCEPTED","REJECTED","CANCELLED"].includes(quotation.status) ? "EXPIRED" : quotation.status;
  const canEditDraft = quotation.status === "DRAFT" && session.user.permissions?.includes("quotations.edit");
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={`Quotation ${quotation.quotationNumber}`} subtitle={`Real quotation preview · ${displayStatus}`} />
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-white/5">
          <div className="flex items-start justify-between border-b border-slate-200 pb-6 dark:border-white/10">
            <div><div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#28394D] text-xl font-bold text-[#C29B4F]">TI</div><h2 className="mt-3 text-xl font-bold">Takaful Iraq for Islamic Takaful Insurance</h2></div>
            <div className="text-left"><p className="font-bold">{quotation.quotationNumber}</p><p className="text-sm text-slate-500">{quotation.validUntil ? `Valid until ${quotation.validUntil.toLocaleDateString("en-GB")}` : "No valid-until date"}</p></div>
          </div>
          <div className="my-6 grid gap-4 md:grid-cols-2">
            <div><h3 className="font-bold">Customer</h3><p className="text-slate-500">{quotation.company?.name ?? quotation.customerType}</p></div>
            <div><h3 className="font-bold">Insurance Information</h3><p className="text-slate-500">{quotation.insuranceType?.nameEn ?? "-"} · Sum insured {quotation.sumInsured?.toString() ?? "-"} {quotation.currency}</p></div>
          </div>
          <RealDataTable rows={[{ basePremium: quotation.basePremium.toString(), discountType: quotation.discountType, discountValue: quotation.discountValue?.toString(), discountAmount: quotation.discountAmount?.toString(), finalPremium: quotation.finalPremium.toString(), currency: quotation.currency }]} columns={["basePremium","discountType","discountValue","discountAmount","finalPremium","currency"]} />
          <div className="mt-10 flex justify-between"><span>Authorized Signature</span><span className="text-sm text-slate-500">PDF/email integration not configured</span></div>
        </section>
        {canEditDraft && (
          <form action={updateQuotationAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <input type="hidden" name="id" value={quotation.id} />
            <h2 className="text-lg font-bold">Edit draft quotation</h2>
            <p className="mt-1 text-sm text-slate-500">Only draft business fields are editable. Premium totals are recalculated on the server.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <select name="customerType" defaultValue={quotation.customerType} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>COMPANY</option><option>INDIVIDUAL</option></select>
              <select name="companyId" defaultValue={quotation.companyId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="contactId" defaultValue={quotation.contactId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Contact</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select>
              <select name="leadId" defaultValue={quotation.leadId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Lead</option>{leads.map((item) => <option key={item.id} value={item.id}>{item.leadNumber}</option>)}</select>
              <select name="opportunityId" defaultValue={quotation.opportunityId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Opportunity</option>{opportunities.map((item) => <option key={item.id} value={item.id}>{item.opportunityNumber} · {item.name}</option>)}</select>
              <select name="insuranceTypeId" defaultValue={quotation.insuranceTypeId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Insurance type</option>{insuranceTypes.map((item) => <option key={item.id} value={item.id}>{item.nameEn}</option>)}</select>
              <input name="sumInsured" defaultValue={quotation.sumInsured?.toString() ?? ""} placeholder="Sum insured" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="currency" defaultValue={quotation.currency} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>IQD</option><option>USD</option></select>
              <input name="basePremium" required defaultValue={quotation.basePremium.toString()} placeholder="Base premium" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="discountType" defaultValue={quotation.discountType} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option>NONE</option><option>PERCENTAGE</option><option>FIXED</option></select>
              <input name="discountValue" defaultValue={quotation.discountValue?.toString() ?? ""} placeholder="Discount value" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="validFrom" type="date" defaultValue={quotation.validFrom?.toISOString().slice(0, 10) ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <input name="validUntil" type="date" defaultValue={quotation.validUntil?.toISOString().slice(0, 10) ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <textarea name="terms" defaultValue={quotation.terms ?? ""} placeholder="Terms" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <textarea name="conditions" defaultValue={quotation.conditions ?? ""} placeholder="Conditions" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <textarea name="notes" defaultValue={quotation.notes ?? ""} placeholder="Notes" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
            </div>
            <Button className="mt-4" variant="gold">Save draft changes</Button>
          </form>
        )}
        <form action={createNoteAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
          <input type="hidden" name="quotationId" value={quotation.id} />
          <input type="hidden" name="returnPath" value={`/quotations/${quotation.id}`} />
          <h2 className="text-lg font-bold">Add note</h2>
          <textarea name="content" required className="mt-3 min-h-24 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" />
          <Button className="mt-3" variant="gold">Save note</Button>
        </form>
        <RealDataTable rows={quotation.notesList.map((item) => ({ author: item.createdBy?.displayName, content: item.content, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["author","content","created"]} />
        <RealDataTable rows={quotation.activities.map((item) => ({ title: item.title, description: item.description, user: item.user?.displayName, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["title","description","user","created"]} />
      </div>
    </AppShell>
  );
}
