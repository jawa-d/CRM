import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { createNoteAction } from "@/app/notes/actions";

export default async function Page({ params }: PageProps<"/visits/[id]">) {
  const session = await requirePermission("visits.view");
  const { id } = await params;
  const visit = await prisma.visit.findUnique({
    where: { id },
    include: {
      company: { select: { name: true } },
      contact: { select: { firstName: true, lastName: true } },
      opportunity: { select: { name: true, assignedToId: true } },
      employee: { select: { displayName: true } },
      notesList: { select: { content: true, createdAt: true, createdBy: { select: { displayName: true } } } },
      activities: { orderBy: { createdAt: "desc" }, take: 20, select: { title: true, description: true, createdAt: true, user: { select: { displayName: true } } } },
    },
  });
  if (!visit) notFound();
  if (session.user.roles?.includes("SALES_EMPLOYEE") && visit.employeeId !== session.user.id && visit.opportunity?.assignedToId !== session.user.id) redirect("/403");
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={`Visit ${visit.visitNumber}`} subtitle={`${visit.company?.name ?? "Unlinked company"} · ${visit.visitDate.toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad" })}`} />
        <RealDataTable rows={[{
          number: visit.visitNumber,
          company: visit.company?.name,
          contact: visit.contact ? `${visit.contact.firstName} ${visit.contact.lastName}` : undefined,
          opportunity: visit.opportunity?.name,
          employee: visit.employee?.displayName,
          date: visit.visitDate.toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad" }),
          purpose: visit.purpose,
          discussion: visit.discussion,
          requirements: visit.customerRequirements,
          result: visit.result,
          nextAction: visit.nextAction,
          nextFollowUp: visit.nextFollowUpAt?.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }),
          notes: visit.notes,
        }]} columns={["number","company","contact","opportunity","employee","date","purpose","discussion","requirements","result","nextAction","nextFollowUp","notes"]} />
        <form action={createNoteAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
          <input type="hidden" name="visitId" value={visit.id} />
          <input type="hidden" name="returnPath" value={`/visits/${visit.id}`} />
          <h2 className="text-lg font-bold">Add note</h2>
          <textarea name="content" required className="mt-3 min-h-24 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" />
          <Button className="mt-3" variant="gold">Save note</Button>
        </form>
        <RealDataTable rows={visit.notesList.map((item) => ({ author: item.createdBy?.displayName, content: item.content, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["author","content","created"]} />
        <RealDataTable rows={visit.activities.map((item) => ({ title: item.title, description: item.description, user: item.user?.displayName, created: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }) }))} columns={["title","description","user","created"]} />
      </div>
    </AppShell>
  );
}
