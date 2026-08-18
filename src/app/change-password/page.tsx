import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/crm/crm-pages";
import { requireAuth } from "@/lib/auth/rbac";
import { changePasswordAction } from "@/app/profile/actions";

export default async function Page() {
  await requireAuth();
  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <PageHeader title="Change password" subtitle="Your account requires a password update before continuing." />
        <form action={changePasswordAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
          <div className="grid gap-3">
            <input name="currentPassword" required type="password" placeholder="Current password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
            <input name="newPassword" required type="password" placeholder="New password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
            <input name="confirmPassword" required type="password" placeholder="Confirm password" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
          </div>
          <p className="mt-2 text-xs text-slate-500">Minimum 12 characters with letters and numbers.</p>
          <Button variant="gold" className="mt-4">Update password</Button>
        </form>
      </div>
    </AppShell>
  );
}
