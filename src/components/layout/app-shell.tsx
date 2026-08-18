"use client";

import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 dark:bg-[#0f1825] dark:text-slate-100">
      {drawer && <div className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={() => setDrawer(false)} />}
      <div className={cn("fixed inset-y-0 right-0 z-50 transition lg:hidden", drawer ? "translate-x-0" : "translate-x-full")}>
        <Sidebar collapsed={false} setCollapsed={() => setDrawer(false)} />
      </div>
      <div className="flex min-h-screen">
        <div className="hidden lg:block">
          <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
        </div>
        <div className="min-w-0 flex-1">
          <TopHeader onMenu={() => setDrawer(true)} dark={dark} setDark={setDark} />
          <main className="mx-auto w-full max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
