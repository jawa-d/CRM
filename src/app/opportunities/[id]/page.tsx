import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { createNoteAction } from "@/app/notes/actions";

export default async function Page({ params }: PageProps<"/opportunities/[id]">) {
  const session = await requirePermission("opportunities.view");
  const { id } = await params;
  const opportunity = await prisma.opportunity.findUnique({
    where: { id },
    include: {
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      lead: { select: { leadNumber: true } },
      insuranceType: { select: { nameEn: true } },
      source: { select: { nameEn: true } },
      assignedTo: { select: { displayName: true } },
      quotations: { select: { id: true, quotationNumber: true, status: true, finalPremium: true, currency: true } },
      followUps: { select: { id: true, subject: true, status: true, scheduledAt: true } },
      notes: { select: { id: true, content: true, createdAt: true, createdBy: { select: { displayName: true } } } },
      activities: { orderBy: { createdAt: "desc" }, take: 20, select: { title: true, description: true, createdAt: true, user: { select: { displayName: true } } } },
    },
  });
  if (!opportunity) notFound();
  if (session.user.roles?.includes("SALES_EMPLOYEE") && opportunity.assignedToId !== session.user.id) redirect("/403");
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={opportunity.name} subtitle={`${opportunity.opportunityNumber} · ${opportunity.stage}`} />
        <RealDataTable rows={[{
          number: opportunity.opportunityNumber,
          company: opportunity.company?.name,
          contact: opportunity.contact ? `${opportunity.contact.firstName} ${opportunity.contact.lastName}` : undefined,
          lead: opportunity.lead?.leadNumber,
          type: opportunity.insuranceType?.nameEn,
          source: opportunity.source?.nameEn,
          stage: opportunity.stage,
          sum: opportunity.sumInsured?.toString(),
          premium: opportunity.expectedPremium?.toString(),
          currency: opportunity.currency,
          probability: `${opportunity.probability}%`,
          owner: opportunity.assignedTo?.displayName,
        }]} columns={["number","company","contact","lead","type","source","stage","sum","premium","currency","probability","owner"]} />
        <RealDataTable rows={opportunity.quotations.map((item) => ({ id: item.id, number: item.quotationNumber, status: item.status, final: `${item.finalPremium.toString()} ${item.currency}` }))} columns={["number","status","final"]} hrefBase="/quotations" />
        <RealDataTable rows={opportunity.followUps.map((item) => ({ subject: item.subject, status: item.status, scheduled: item.scheduledAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["subject","status","scheduled"]} />
        <form action={createNoteAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
          <input type="hidden" name="opportunityId" value={opportunity.id} />
          <input type="hidden" name="returnPath" value={`/opportunities/${opportunity.id}`} />
          <h2 className="text-lg font-bold">Add note</h2>
          <textarea name="content" required className="mt-3 min-h-24 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" />
          <Button className="mt-3" variant="gold">Save note</Button>
        </form>
        <RealDataTable rows={opportunity.notes.map((item) => ({ author: item.createdBy?.displayName, content: item.content, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["author","content","created"]} />
        <RealDataTable rows={opportunity.activities.map((item) => ({ title: item.title, description: item.description, user: item.user?.displayName, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["title","description","user","created"]} />
      </div>
    </AppShell>
  );
}
