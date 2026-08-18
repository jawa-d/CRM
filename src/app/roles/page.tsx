import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { updateRolePermissionsAction } from "./actions";

export default async function Page() {
  const session = await requirePermission("roles.view");
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { displayNameEn: "asc" },
      include: { users: true, permissions: { include: { permission: true } } },
    }),
    prisma.permission.findMany({ orderBy: [{ module: "asc" }, { action: "asc" }] }),
  ]);
  const canManage = (session.user.permissions ?? []).includes("roles.manage");
  const grouped = permissions.reduce<Record<string, typeof permissions>>((acc, permission) => {
    acc[permission.module] ??= [];
    acc[permission.module].push(permission);
    return acc;
  }, {});

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Roles and permissions" subtitle="Database-backed RBAC matrix for system roles and module actions." />
        <div className="grid gap-4 xl:grid-cols-2">
          {roles.map((role) => {
            const selected = new Set(role.permissions.map((entry) => entry.permissionId));
            return (
              <section key={role.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#25364A] dark:text-white">{role.displayNameEn}</h2>
                    <p className="text-sm text-slate-500">{role.description}</p>
                  </div>
                  <div className="flex gap-2"><Badge>{role.name}</Badge><Badge>{`${role.users.length} users`}</Badge></div>
                </div>
                <form action={updateRolePermissionsAction} className="mt-4 space-y-4">
                  <input type="hidden" name="roleId" value={role.id} />
                  {Object.entries(grouped).map(([module, items]) => (
                    <fieldset key={module} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                      <legend className="px-2 text-sm font-bold uppercase text-slate-500">{module}</legend>
                      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
                        {items.map((permission) => (
                          <label key={permission.id} className="flex items-center gap-2 text-sm">
                            <input name="permissionId" type="checkbox" value={permission.id} defaultChecked={selected.has(permission.id)} disabled={!canManage} />
                            {permission.action}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                  {canManage && <Button variant="gold">Save permissions</Button>}
                </form>
              </section>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
