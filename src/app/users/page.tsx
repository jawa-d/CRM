import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignRoleAction, createUserAction, updateUserStatusAction } from "./actions";

export default async function Page() {
  const session = await requirePermission("users.view");
  const [users, roles] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        displayName: true,
        email: true,
        department: true,
        jobTitle: true,
        status: true,
        lastLoginAt: true,
        roles: { select: { role: { select: { id: true, name: true, displayNameEn: true } } } },
      },
    }),
    prisma.role.findMany({ orderBy: { displayNameEn: "asc" }, select: { id: true, displayNameEn: true, name: true } }),
  ]);
  const permissions = session.user.permissions ?? [];
  const canCreate = permissions.includes("users.create");
  const canEdit = permissions.includes("users.edit");
  const canManage = permissions.includes("users.manage");

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Users" subtitle="Database-backed users, roles, account status, and initial password controls." />
        {canCreate && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold text-[#25364A] dark:text-white">Create user</h2>
            <form action={createUserAction} className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <input name="firstName" required placeholder="First name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <input name="lastName" required placeholder="Last name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <input name="email" required type="email" placeholder="Email" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <input name="phone" placeholder="Phone" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <input name="department" placeholder="Department" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <input name="jobTitle" placeholder="Job title" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <select name="roleId" required className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]">
                {roles.map((role) => <option key={role.id} value={role.id}>{role.displayNameEn}</option>)}
              </select>
              <input name="password" required type="password" placeholder="Temporary password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              <Button variant="gold" className="md:col-span-2 xl:col-span-4">Create user</Button>
            </form>
          </section>
        )}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 dark:bg-white/5 dark:text-slate-300">
                <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last login</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/80 dark:hover:bg-white/5">
                    <td className="px-4 py-3"><b>{user.displayName}</b><p className="text-xs text-slate-500">{user.email}</p></td>
                    <td className="px-4 py-3">{user.department ?? "-"}<p className="text-xs text-slate-500">{user.jobTitle ?? ""}</p></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{user.roles.map(({ role }) => <Badge key={role.id}>{role.displayNameEn}</Badge>)}</div></td>
                    <td className="px-4 py-3"><Badge>{user.status}</Badge></td>
                    <td className="px-4 py-3">{user.lastLoginAt?.toLocaleString() ?? "-"}</td>
                    <td className="space-y-2 px-4 py-3">
                      {canEdit && (
                        <form action={updateUserStatusAction} className="flex gap-2">
                          <input type="hidden" name="userId" value={user.id} />
                          <select name="status" defaultValue={user.status} className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2">
                            {["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"].map((status) => <option key={status}>{status}</option>)}
                          </select>
                          <Button size="sm">Save</Button>
                        </form>
                      )}
                      {canManage && (
                        <form action={assignRoleAction} className="flex gap-2">
                          <input type="hidden" name="userId" value={user.id} />
                          <select name="roleId" className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2">{roles.map((role) => <option key={role.id} value={role.id}>{role.displayNameEn}</option>)}</select>
                          <Button size="sm" variant="outline">Add role</Button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
