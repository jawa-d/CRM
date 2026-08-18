import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { RealDataTable } from "@/components/crm/real-data-table";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";

const pageSize = 50;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("audit.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const search = String(params.search ?? "").trim();
  const action = String(params.action ?? "").trim();
  const entityType = String(params.entityType ?? "").trim();
  const where: Prisma.AuditLogWhereInput = {
    ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
    ...(entityType ? { entityType: { equals: entityType, mode: "insensitive" } } : {}),
    ...(search ? { OR: [{ action: { contains: search, mode: "insensitive" } }, { entityType: { contains: search, mode: "insensitive" } }, { entityId: { contains: search, mode: "insensitive" } }, { user: { displayName: { contains: search, mode: "insensitive" } } }] } : {}),
  };
  const [logs, total, users] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, select: { id: true, action: true, entityType: true, entityId: true, createdAt: true, user: { select: { displayName: true, email: true } } } }),
    prisma.auditLog.count({ where }),
    prisma.user.findMany({ orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  const rows = logs.map((item) => ({ timestamp: item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" }), user: item.user?.displayName ?? "System", action: item.action, entityType: item.entityType, entityId: item.entityId }));
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Audit Log" subtitle="Read-only security and business mutation trace from Neon." />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-4">
            <input name="search" defaultValue={search} placeholder="Search audit" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <input name="action" defaultValue={action} placeholder="Action" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <input name="entityType" defaultValue={entityType} placeholder="Entity type" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/10 dark:bg-white/5" />
            <button className="rounded-xl bg-[#C29B4F] px-4 font-bold text-white">Apply</button>
          </form>
          <p className="mt-3 text-xs text-slate-500">User filter source loaded: {users.length} users. Audit values are summarized; secrets are not displayed.</p>
        </section>
        <RealDataTable rows={rows} columns={["timestamp","user","action","entityType","entityId"]} />
        <p className="text-sm text-slate-500">{total} audit rows · page {page}</p>
      </div>
    </AppShell>
  );
}
