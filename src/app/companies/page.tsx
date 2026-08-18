import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { archiveCompanyAction, createCompanyAction } from "./actions";

const pageSize = 20;

export default async function Page({ searchParams }: PageProps<"/companies">) {
  const session = await requirePermission("companies.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const search = String(params.search ?? "").trim();
  const status = String(params.status ?? "");
  const industry = String(params.industry ?? "");
  const manager = String(params.manager ?? "");
  const where: Prisma.CompanyWhereInput = {
    ...(search ? { OR: [
      { name: { contains: search, mode: "insensitive" } },
      { nameEn: { contains: search, mode: "insensitive" } },
      { companyCode: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ] } : {}),
    ...(status ? { status: status as never } : {}),
    ...(industry ? { industry } : {}),
    ...(manager ? { accountManagerId: manager } : {}),
  };
  const [companies, total, users, industries] = await Promise.all([
    prisma.company.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, select: { id: true, companyCode: true, name: true, industry: true, phone: true, email: true, status: true, accountManager: { select: { displayName: true } }, contacts: { take: 1, where: { isPrimary: true }, select: { firstName: true, lastName: true } }, _count: { select: { leads: true, contacts: true } } } }),
    prisma.company.count({ where }),
    prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
    prisma.company.findMany({ where: { industry: { not: null } }, distinct: ["industry"], select: { industry: true }, orderBy: { industry: "asc" } }),
  ]);
  const permissions = session.user.permissions ?? [];
  const canCreate = permissions.includes("companies.create");
  const canArchive = permissions.includes("companies.archive");
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title="Companies" subtitle="Real company records from Neon PostgreSQL." />
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <form className="grid gap-3 md:grid-cols-5">
            <input name="search" defaultValue={search} placeholder="Search companies" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3" />
            <select name="status" defaultValue={status} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All statuses</option>{["ACTIVE","INACTIVE","STRATEGIC","ARCHIVED"].map((x)=><option key={x}>{x}</option>)}</select>
            <select name="industry" defaultValue={industry} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All industries</option>{industries.map((x)=><option key={x.industry ?? ""} value={x.industry ?? ""}>{x.industry}</option>)}</select>
            <select name="manager" defaultValue={manager} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All managers</option>{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select>
            <Button variant="gold">Apply filters</Button>
          </form>
        </section>
        {canCreate && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
            <h2 className="text-lg font-bold">Add company</h2>
            <form action={createCompanyAction} className="mt-4 grid gap-3 md:grid-cols-3">
              {["name","nameEn","industry","companySize","phone","secondaryPhone","email","website","governorate"].map((name)=><input key={name} name={name} required={name==="name"} placeholder={name} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3" />)}
              <select name="accountManagerId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">No manager</option>{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select>
              <select name="status" defaultValue="ACTIVE" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3">{["ACTIVE","INACTIVE","STRATEGIC"].map((x)=><option key={x}>{x}</option>)}</select>
              <textarea name="address" placeholder="address" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3" />
              <Button variant="gold" className="md:col-span-3">Create company</Button>
            </form>
          </section>
        )}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
          {companies.length === 0 ? <EmptyState title="No companies" body="No real company records match the current filters." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-right text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500"><tr>{["Code","Company","Industry","Contact","Phone","Manager","Counts","Status","Actions"].map((h)=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-100">{companies.map((c)=><tr key={c.id}><td className="px-4 py-3">{c.companyCode}</td><td className="px-4 py-3"><b>{c.name}</b><p className="text-xs text-slate-500">{c.email ?? "-"}</p></td><td className="px-4 py-3">{c.industry ?? "-"}</td><td className="px-4 py-3">{c.contacts[0] ? `${c.contacts[0].firstName} ${c.contacts[0].lastName}` : "-"}</td><td className="px-4 py-3">{c.phone ?? "-"}</td><td className="px-4 py-3">{c.accountManager?.displayName ?? "-"}</td><td className="px-4 py-3">{c._count.contacts} contacts · {c._count.leads} leads</td><td className="px-4 py-3"><Badge>{c.status}</Badge></td><td className="px-4 py-3"><div className="flex gap-2"><Link href={`/companies/${c.id}`}><Button size="sm">View</Button></Link>{canArchive && c.status !== "ARCHIVED" && <form action={archiveCompanyAction}><input type="hidden" name="id" value={c.id}/><Button size="sm" variant="outline">Archive</Button></form>}</div></td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
        <div className="flex items-center justify-between"><span className="text-sm text-slate-500">{total} records · page {page} of {totalPages}</span><div className="flex gap-2">{page > 1 && <Link href={`/companies?page=${page - 1}`}><Button variant="outline">Previous</Button></Link>}{page < totalPages && <Link href={`/companies?page=${page + 1}`}><Button variant="outline">Next</Button></Link>}</div></div>
      </div>
    </AppShell>
  );
}
