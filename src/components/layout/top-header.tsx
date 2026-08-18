"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { Bell, ChevronDown, LogOut, Menu, Moon, Plus, Search, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const quickAdd = [
  ["Lead", "/leads"],
  ["Company", "/companies"],
  ["Contact", "/contacts"],
  ["Opportunity", "/opportunities"],
  ["Quotation", "/quotations"],
  ["Follow-up", "/follow-ups"],
  ["Visit", "/visits"],
  ["Task", "/tasks"],
];

export function TopHeader({ onMenu, dark, setDark }: { onMenu: () => void; dark: boolean; setDark: (value: boolean) => void }) {
  const { data: session } = useSession();
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [groups, setGroups] = useState<{ label: string; items: { title: string; subtitle?: string; href: string }[] }[]>([]);
  const [english, setEnglish] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setQuickOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.documentElement.lang = english ? "en" : "ar";
    document.documentElement.dir = english ? "ltr" : "rtl";
  }, [english]);

  useEffect(() => {
    if (!searchOpen || search.trim().length < 2) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(search.trim())}`, { signal: controller.signal });
      if (response.ok) {
        const data = await response.json();
        setGroups(data.groups ?? []);
      }
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [search, searchOpen]);

  const displayName = session?.user.displayName ?? session?.user.name ?? "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#111b2a]/85">
      <div className="flex h-20 items-center gap-3 px-4 lg:px-6">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu}>
          <Menu className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Home / Dashboard</p>
          <h1 className="truncate text-lg font-bold text-[#25364A] dark:text-white">Sales Performance Dashboard</h1>
        </div>
        <button aria-label="Open global search" onClick={() => setSearchOpen(true)} className="hidden h-11 min-w-72 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-500 transition hover:border-[#C29B4F] dark:border-white/10 dark:bg-white/5 dark:text-slate-300 md:flex">
          <Search className="h-4 w-4" />
          Search customer, company, phone or quotation...
          <kbd className="mr-auto rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs dark:border-white/10 dark:bg-white/10">Ctrl K</kbd>
        </button>
        <Button aria-label="Open global search" variant="ghost" size="icon" className="md:hidden" onClick={() => setSearchOpen(true)}>
          <Search className="h-5 w-5" />
        </Button>
        <div className="relative">
          <Button aria-haspopup="menu" aria-expanded={quickOpen} className="hidden sm:inline-flex" variant="gold" onClick={() => setQuickOpen(!quickOpen)}>
            <Plus className="h-4 w-4" />
            Quick Add
          </Button>
          {quickOpen && (
            <div role="menu" className="absolute left-0 top-12 z-40 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#172233]">
              {quickAdd.map(([label, href]) => <Link role="menuitem" key={label} href={href} onClick={() => setQuickOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/10">{label}</Link>)}
            </div>
          )}
        </div>
        <Button variant="ghost" className="hidden font-semibold md:inline-flex" onClick={() => setEnglish(!english)}>{english ? "EN | AR" : "AR | EN"}</Button>
        <Button variant="ghost" size="icon" onClick={() => setDark(!dark)}>
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </Button>
        <Link href="/notifications"><Button variant="ghost" size="icon" className="relative"><Bell className="h-5 w-5" /><span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-[#C29B4F]" /></Button></Link>
        <Link href="/profile" className="hidden items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-right dark:border-white/10 dark:bg-white/5 sm:flex">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#28394D] text-sm font-bold text-white">{initials}</div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-white">{displayName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{session?.user.roles?.[0] ?? "Signed in"}</p>
          </div>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </Link>
        <Button aria-label="Logout" variant="ghost" size="icon" onClick={() => signOut({ callbackUrl: "/login" })}>
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
      {searchOpen && (
        <div role="dialog" aria-modal="true" aria-label="Global search" className="fixed inset-0 z-50 grid place-items-start bg-slate-950/40 p-4 pt-24" onClick={() => setSearchOpen(false)}>
          <div className="mx-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-white/10 dark:bg-[#172233]" onClick={(e) => e.stopPropagation()}>
            <div className="relative"><Search className="absolute right-3 top-3 h-5 w-5 text-slate-400" /><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pr-11 pl-3 outline-none focus:border-[#C29B4F] dark:border-white/10 dark:bg-white/5" placeholder="Search all CRM records..." /></div>
            <p className="px-2 pt-4 text-xs font-bold uppercase text-slate-400">Global search</p>
            {search.trim().length < 2 ? <p className="rounded-xl px-3 py-3 text-sm text-slate-500">Type at least 2 characters.</p> : groups.length === 0 ? <p className="rounded-xl px-3 py-3 text-sm text-slate-500">No permitted records found.</p> : <div className="mt-2 grid gap-3">{groups.map((group) => <section key={group.label}><h3 className="px-2 text-xs font-bold uppercase text-slate-400">{group.label}</h3>{group.items.map((item) => <Link key={item.href} href={item.href} onClick={() => setSearchOpen(false)} className="block rounded-xl px-3 py-3 text-right text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/10">{item.title}<span className="mt-1 block text-xs font-normal text-slate-500">{item.subtitle ?? ""}</span></Link>)}</section>)}</div>}
          </div>
        </div>
      )}
    </header>
  );
}
