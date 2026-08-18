import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { createdOrAssignedTaskWhere } from "@/lib/crm/permissions";
import { changeTaskStatusAction, createTaskAction } from "./actions";

export default async function Page({ searchParams }: PageProps<"/tasks">) {
  const session = await requirePermission("tasks.view");
  const params = await searchParams;
  const status = String(params.status ?? "");
  const where: Prisma.TaskWhereInput = {
    ...createdOrAssignedTaskWhere(session),
    ...(status ? { status: status as never } : {}),
  };
  const [tasks, companies, leads, opportunities, users] = await Promise.all([
  prisma.task.findMany({
    where,
    orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    take: 50,
    select: {
      id: true,
      title: true,
      description: true,
      priority: true,
      status: true,
      dueAt: true,
      completedAt: true,
      lead: { select: { leadNumber: true } },
      company: { select: { name: true } },
      opportunity: { select: { name: true } },
      assignedTo: { select: { displayName: true } },
      createdBy: { select: { displayName: true } },
    },
  }),
  prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  prisma.lead.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, leadNumber: true } }),
  prisma.opportunity.findMany({ where: session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {}, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, opportunityNumber: true, name: true } }),
  prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  const rows = tasks.map((item) => ({
    id: item.id,
    title: item.title,
    company: item.company?.name,
    lead: item.lead?.leadNumber,
    opportunity: item.opportunity?.name,
    assigned: item.assignedTo?.displayName,
    createdBy: item.createdBy?.displayName,
    due: item.dueAt?.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }),
    status: item.status,
    priority: item.priority,
    completed: item.completedAt?.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }),
  }));
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Tasks" subtitle="Real tasks from Neon. Sales employees see only tasks they created or were assigned." action={session.user.permissions?.includes("tasks.create") ? "Add task" : undefined} />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-[220px_120px]">
            <select name="status" defaultValue={status} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">
              <option value="">All statuses</option>
              {["TODO","IN_PROGRESS","COMPLETED","CANCELLED"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <button className="rounded-xl bg-[#C29B4F] px-4 font-bold text-white">Apply</button>
          </form>
        </section>
        {session.user.permissions?.includes("tasks.create") && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Create task</h2>
            <form action={createTaskAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4">
              <input name="title" required placeholder="Title" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Company</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <select name="leadId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Lead</option>{leads.map((item) => <option key={item.id} value={item.id}>{item.leadNumber}</option>)}</select>
              <select name="opportunityId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Opportunity</option>{opportunities.map((item) => <option key={item.id} value={item.id}>{item.opportunityNumber} · {item.name}</option>)}</select>
              <select name="assignedToId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5"><option value="">Assignee</option>{users.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select>
              <select name="priority" defaultValue="MEDIUM" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">{["LOW","MEDIUM","HIGH","URGENT"].map((item) => <option key={item}>{item}</option>)}</select>
              <select name="status" defaultValue="TODO" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5">{["TODO","IN_PROGRESS","COMPLETED","CANCELLED"].map((item) => <option key={item}>{item}</option>)}</select>
              <input name="dueAt" type="datetime-local" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
              <textarea name="description" placeholder="Description" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4 dark:border-white/10 dark:bg-white/5" />
              <Button variant="gold" className="md:col-span-3 xl:col-span-4">Create task</Button>
            </form>
          </section>
        )}
        <RealDataTable rows={rows} columns={["title","company","lead","opportunity","assigned","createdBy","due","status","priority","completed"]} />
        {session.user.permissions?.includes("tasks.edit") && tasks.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Task status</h2>
            <div className="mt-4 grid gap-3">
              {tasks.map((item) => (
                <form key={item.id} action={changeTaskStatusAction} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <input type="hidden" name="id" value={item.id} />
                  <span className="min-w-64 flex-1 font-semibold">{item.title}</span>
                  <select name="status" defaultValue={item.status} className="h-9 rounded-lg border border-slate-200 bg-white px-2 dark:border-white/10 dark:bg-[#172233]">{["TODO","IN_PROGRESS","COMPLETED","CANCELLED"].map((statusItem) => <option key={statusItem}>{statusItem}</option>)}</select>
                  <Button size="sm" variant="outline">Save</Button>
                </form>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
