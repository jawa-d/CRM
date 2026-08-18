import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { createContactAction } from "./actions";

const pageSize = 20;

export default async function Page({ searchParams }: PageProps<"/contacts">) {
  const session = await requirePermission("contacts.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const search = String(params.search ?? "").trim();
  const companyId = String(params.companyId ?? "");
  const department = String(params.department ?? "");
  const where: Prisma.ContactWhereInput = {
    ...(search ? { OR: [
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
    ] } : {}),
    ...(companyId ? { companyId } : {}),
    ...(department ? { department } : {}),
  };
  const [contacts, total, companies, departments] = await Promise.all([
    prisma.contact.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, select: { id: true, firstName: true, lastName: true, jobTitle: true, department: true, phone: true, whatsapp: true, email: true, isPrimary: true, company: { select: { id: true, name: true } } } }),
    prisma.contact.count({ where }),
    prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.contact.findMany({ where: { department: { not: null } }, distinct: ["department"], select: { department: true }, orderBy: { department: "asc" } }),
  ]);
  const canCreate = (session.user.permissions ?? []).includes("contacts.create");
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return <AppShell><div className="space-y-5">
    <PageHeader title="Contacts" subtitle="Real contact records and company relationships from Neon." />
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5"><form className="grid gap-3 md:grid-cols-4"><input name="search" defaultValue={search} placeholder="Search contacts" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><select name="companyId" defaultValue={companyId} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All companies</option>{companies.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select name="department" defaultValue={department} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All departments</option>{departments.map((d)=><option key={d.department ?? ""} value={d.department ?? ""}>{d.department}</option>)}</select><Button variant="gold">Apply filters</Button></form></section>
    {canCreate && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h2 className="text-lg font-bold">Add contact</h2><form action={createContactAction} className="mt-4 grid gap-3 md:grid-cols-3"><select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">No company</option>{companies.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{["firstName","lastName","jobTitle","department","phone","secondaryPhone","whatsapp","email"].map((name)=><input key={name} name={name} required={["firstName","lastName"].includes(name)} placeholder={name} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>)}<label className="flex items-center gap-2"><input name="isPrimary" type="checkbox"/> Primary contact</label><textarea name="notes" placeholder="notes" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3"/><Button variant="gold" className="md:col-span-3">Create contact</Button></form></section>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">{contacts.length === 0 ? <EmptyState title="No contacts" body="No real contact records match the current filters." /> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-right text-sm"><thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500"><tr>{["Name","Company","Position","Phone","WhatsApp","Email","Primary","Actions"].map((h)=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{contacts.map((c)=><tr key={c.id}><td className="px-4 py-3"><b>{c.firstName} {c.lastName}</b><p className="text-xs text-slate-500">{c.department ?? "-"}</p></td><td className="px-4 py-3">{c.company?.name ?? "-"}</td><td className="px-4 py-3">{c.jobTitle ?? "-"}</td><td className="px-4 py-3">{c.phone ?? "-"}</td><td className="px-4 py-3">{c.whatsapp ?? "-"}</td><td className="px-4 py-3">{c.email ?? "-"}</td><td className="px-4 py-3">{c.isPrimary ? <Badge>Primary</Badge> : "-"}</td><td className="px-4 py-3"><Link href={`/contacts/${c.id}`}><Button size="sm">View</Button></Link></td></tr>)}</tbody></table></div>}</section>
    <div className="flex items-center justify-between"><span className="text-sm text-slate-500">{total} records · page {page} of {totalPages}</span><div className="flex gap-2">{page > 1 && <Link href={`/contacts?page=${page - 1}`}><Button variant="outline">Previous</Button></Link>}{page < totalPages && <Link href={`/contacts?page=${page + 1}`}><Button variant="outline">Next</Button></Link>}</div></div>
  </div></AppShell>;
}
