"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { BarChart3, Building2, CalendarCheck, ClipboardCheck, FileText, Home, KanbanSquare, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, SlidersHorizontal, UserCog, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const nav = [
  ["Dashboard", "/dashboard", Home, "dashboard.view"],
  ["Leads", "/leads", KanbanSquare, "leads.view"],
  ["Companies", "/companies", Building2, "companies.view"],
  ["Contacts", "/contacts", UsersRound, "contacts.view"],
  ["Opportunities", "/opportunities", ShieldCheck, "opportunities.view"],
  ["Pipeline", "/pipeline", KanbanSquare, "opportunities.view"],
  ["Quotations", "/quotations", FileText, "quotations.view"],
  ["Follow-ups", "/follow-ups", CalendarCheck, "followups.view"],
  ["Visits", "/visits", ClipboardCheck, "visits.view"],
  ["Tasks", "/tasks", SlidersHorizontal, "tasks.view"],
  ["Reports", "/reports", BarChart3, "reports.view"],
  ["Users", "/users", UserCog, "users.view"],
  ["Roles", "/roles", UserCog, "roles.view"],
  ["Settings", "/settings", Settings, "settings.view"],
] as const;

export function Sidebar({ collapsed, setCollapsed }: { collapsed: boolean; setCollapsed: (value: boolean) => void }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const permissions = session?.user.permissions ?? [];
  const isSuperAdmin = session?.user.roles?.includes("SUPER_ADMIN");
  const visibleNav = status === "loading" || isSuperAdmin
    ? nav
    : nav.filter(([, , , permission]) => permissions.includes(permission));

  return (
    <aside className={cn("flex h-full flex-col border-l border-slate-200 bg-white/95 backdrop-blur dark:border-white/10 dark:bg-[#172233]/95 lg:flex", collapsed ? "w-[86px]" : "w-72")}>
      <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-5 dark:border-white/10">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#28394D] text-lg font-bold text-[#C29B4F]">TI</div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#28394D] dark:text-white">Takaful Iraq</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">Islamic Takaful Insurance</p>
          </div>
        )}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map(([label, href, Icon]) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={label}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "group relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#28394D] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
                active && "bg-[#28394D] text-white shadow-sm hover:bg-[#28394D] hover:text-white"
              )}
            >
              {active && <span className="absolute inset-y-2 right-0 w-1 rounded-l-full bg-[#C29B4F]" />}
              <Icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-100 p-3 dark:border-white/10">
        <Button variant="ghost" className="w-full" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          {!collapsed && "Collapse"}
        </Button>
      </div>
    </aside>
  );
}
