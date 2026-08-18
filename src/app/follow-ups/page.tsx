import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere } from "@/lib/crm/permissions";
import { cancelFollowUpAction, completeFollowUpAction, createFollowUpAction, rescheduleFollowUpAction } from "./actions";

export default async function Page({ searchParams }: PageProps<"/follow-ups">) {
  const session = await requirePermission("followups.view");
  const params = await searchParams;
  const status = String(params.status ?? "");
  const search = String(params.search ?? "").trim();
  const now = new Date();
  const where: Prisma.FollowUpWhereInput = {
    ...assignedOwnershipWhere(session),
    ...(status === "OVERDUE" ? { status: "PENDING", scheduledAt: { lt: now } } : status ? { status: status as never } : {}),
    ...(search ? { OR: [
      { subject: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
      { opportunity: { name: { contains: search, mode: "insensitive" } } },
    ] } : {}),
  };
  const [followUps, companies, contacts, leads, opportunities, users] = await Promise.all([
  prisma.followUp.findMany({
    where,
    orderBy: { scheduledAt: "asc" },
    take: 50,
    select: {
      id: true,
      subject: true,
      type: true,
      scheduledAt: true,
      completedAt: true,
      status: true,
      priority: true,
      notes: true,
      outcome: true,
      nextAction: true,
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      lead: { select: { leadNumber: true } },
      opportunity: { select: { name: true } },
      assignedTo: { select: { displayName: true } },
    },
  }),
  prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true } }),
  prisma.lead.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, leadNumber: true } }),
  prisma.opportunity.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, opportunityNumber: true, name: true } }),
  prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  const rows = followUps.map((item) => ({
    id: item.id,
    subject: item.subject,
    company: item.company?.name,
    contact: item.contact ? `${item.contact.firstName} ${item.contact.lastName}` : undefined,
    lead: item.lead?.leadNumber,
    opportunity: item.opportunity?.name,
    type: item.type,
    scheduled: item.scheduledAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }),
    status: item.status === "PENDING" && item.scheduledAt < now ? "OVERDUE" : item.status,
    priority: item.priority,
    owner: item.assignedTo?.displayName,
    outcome: item.outcome,
    nextAction: item.nextAction,
  }));
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Follow-ups" subtitle="Real follow-ups from Neon. Overdue is derived from pending scheduledAt in Asia/Baghdad presentation." action={session.user.permissions?.includes("followups.create") ? "Add follow-up" : undefined} />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-[1fr_220px_120px]">
            <input name="search" defaultValue={search} placeholder="Search follow-ups" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <select name="status" defaultValue={status} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">
              <option value="">All</option>
              {["PENDING","OVERDUE","COMPLETED","CANCELLED","RESCHEDULED"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="rounded-xl bg-[#C29B4F] px-4 font-bold text-white">Apply</button>
          </form>
        </section>
        {session.user.permissions?.includes("followups.create") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Create follow-up</h2>
            <form action={createFollowUpAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <input name="subject" required placeholder="Subject" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="type" defaultValue="PHONE_CALL" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">{["PHONE_CALL","WHATSAPP","EMAIL","MEETING","COMPANY_VISIT","OTHER"].map((item) => <option key={item}>{item}</option>)}</select>
              <input name="scheduledAt" required type="datetime-local" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="priority" defaultValue="MEDIUM" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">{["LOW","MEDIUM","HIGH","URGENT"].map((item) => <option key={item}>{item}</option>)}</select>
              <select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="contactId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Contact</option>{contacts.map((item) => <option key={item.id} value={item.id}>{item.firstName} {item.lastName}</option>)}</select>
              <select name="leadId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Lead</option>{leads.map((item) => <option key={item.id} value={item.id}>{item.leadNumber}</option>)}</select>
              <select name="opportunityId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Opportunity</option>{opportunities.map((item) => <option key={item.id} value={item.id}>{item.opportunityNumber} · {item.name}</option>)}</select>
              <select name="assignedToId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Assignee</option>{users.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select>
              <textarea name="notes" placeholder="Notes" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <Button variant="gold" className="md:col-span-3 xl:col-span-4">Create follow-up</Button>
            </form>
          </section>
        )}
        <RealDataTable rows={rows} columns={["subject","company","contact","lead","opportunity","type","scheduled","status","priority","owner","outcome","nextAction"]} />
        {session.user.permissions?.includes("followups.edit") && followUps.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Follow-up actions</h2>
            <div className="mt-4 grid gap-3">
              {followUps.map((item) => (
                <div key={item.id} className="grid gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5 lg:grid-cols-[1fr_auto_auto_auto]">
                  <p className="font-semibold">{item.subject}</p>
                  <form action={completeFollowUpAction} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><input name="outcome" placeholder="Outcome" className="h-9 w-28 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]"/><input name="nextAction" placeholder="Next action" className="h-9 w-28 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]"/><Button size="sm" variant="outline">Complete</Button></form>
                  <form action={rescheduleFollowUpAction} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={item.id}/><input name="scheduledAt" type="datetime-local" className="h-9 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]"/><Button size="sm" variant="outline">Reschedule</Button></form>
                  <form action={cancelFollowUpAction}><input type="hidden" name="id" value={item.id}/><Button size="sm" variant="outline">Cancel</Button></form>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
