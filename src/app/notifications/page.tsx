import Link from "next/link";
import { Bell } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/crm/crm-pages";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";

export default async function Page() {
  const session = await requirePermission("dashboard.view");
  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, type: true, title: true, message: true, link: true, isRead: true, readAt: true, createdAt: true },
  });
  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Notifications" subtitle="Real notification records from Neon. Users can only view their own notifications." />
        <form action={markAllNotificationsReadAction}>
          <Button variant="outline">Mark all read</Button>
        </form>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5">
          {notifications.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">No notifications.</p> : notifications.map((item) => {
            const body = (
              <div className="flex items-start gap-3 rounded-xl p-3 hover:bg-slate-50 dark:hover:bg-white/5">
                <Bell className={item.isRead ? "mt-1 h-5 w-5 text-slate-400" : "mt-1 h-5 w-5 text-[#C29B4F]"} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{item.title}</b>
                    <Badge>{item.type}</Badge>
                    {!item.isRead && <Badge>UNREAD</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{item.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{item.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Baghdad" })}</p>
                  <form action={markNotificationReadAction} className="mt-2 flex gap-2">
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="isRead" value={item.isRead ? "false" : "true"} />
                    <Button size="sm" variant="outline">{item.isRead ? "Mark unread" : "Mark read"}</Button>
                  </form>
                </div>
              </div>
            );
            return item.link ? <Link key={item.id} href={item.link}>{body}</Link> : <div key={item.id}>{body}</div>;
          })}
        </section>
      </div>
    </AppShell>
  );
}
