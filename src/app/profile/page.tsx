import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { changePasswordAction, updateProfileAction } from "./actions";

export default async function Page() {
  const session = await requireAuth();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      displayName: true,
      email: true,
      phone: true,
      department: true,
      jobTitle: true,
      language: true,
      theme: true,
      roles: { select: { role: { select: { displayNameEn: true } } } },
    },
  });

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Profile" subtitle="Your database-backed user information, preferences, and password controls." />
        <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm dark:border-white/10 dark:bg-white/5">
            <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#28394D] text-2xl font-bold text-[#C29B4F]">{user.displayName.slice(0, 2).toUpperCase()}</div>
            <h2 className="mt-4 text-xl font-bold">{user.displayName}</h2>
            <p className="text-sm text-slate-500">{user.department ?? "Department"} · {user.roles.map((entry) => entry.role.displayNameEn).join(", ")}</p>
          </aside>
          <section className="space-y-4">
            <form action={updateProfileAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
              <h2 className="text-lg font-bold text-[#25364A] dark:text-white">Profile preferences</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <label className="text-sm font-semibold">Display name<input name="displayName" defaultValue={user.displayName} required className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" /></label>
                <label className="text-sm font-semibold">Email<input value={user.email} disabled className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-slate-500" /></label>
                <label className="text-sm font-semibold">Phone<input name="phone" defaultValue={user.phone ?? ""} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" /></label>
                <label className="text-sm font-semibold">Job title<input value={user.jobTitle ?? ""} disabled className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-slate-500" /></label>
                <label className="text-sm font-semibold">Language<select name="language" defaultValue={user.language} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]"><option value="AR">Arabic</option><option value="EN">English</option></select></label>
                <label className="text-sm font-semibold">Theme<select name="theme" defaultValue={user.theme} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]"><option value="SYSTEM">System</option><option value="LIGHT">Light</option><option value="DARK">Dark</option></select></label>
              </div>
              <Button variant="gold" className="mt-4">Save profile</Button>
            </form>
            <form action={changePasswordAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
              <h2 className="text-lg font-bold text-[#25364A] dark:text-white">Change password</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <input name="currentPassword" required type="password" placeholder="Current password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
                <input name="newPassword" required type="password" placeholder="New password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
                <input name="confirmPassword" required type="password" placeholder="Confirm password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
              </div>
              <p className="mt-2 text-xs text-slate-500">Minimum 12 characters with letters and numbers.</p>
              <Button variant="outline" className="mt-4">Update password</Button>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
