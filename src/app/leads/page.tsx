import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { leadOwnershipWhere } from "@/lib/crm/permissions";
import { assignLeadAction, changeLeadStageAction, createLeadAction } from "./actions";

const pageSize = 20;

export default async function Page({ searchParams }: PageProps<"/leads">) {
  const session = await requirePermission("leads.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));
  const search = String(params.search ?? "").trim();
  const stage = String(params.stage ?? "");
  const insuranceTypeId = String(params.insuranceTypeId ?? "");
  const sourceId = String(params.sourceId ?? "");
  const assignedToId = String(params.assignedToId ?? "");
  const priority = String(params.priority ?? "");
  const customerType = String(params.customerType ?? "");
  const ownership = leadOwnershipWhere(session);
  const where: Prisma.LeadWhereInput = {
    ...ownership,
    ...(search ? { OR: [
      { leadNumber: { contains: search, mode: "insensitive" } },
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
      { contact: { firstName: { contains: search, mode: "insensitive" } } },
      { contact: { lastName: { contains: search, mode: "insensitive" } } },
    ] } : {}),
    ...(stage ? { stage: stage as never } : {}),
    ...(insuranceTypeId ? { insuranceTypeId } : {}),
    ...(sourceId ? { sourceId } : {}),
    ...(assignedToId ? { assignedToId } : {}),
    ...(priority ? { priority: priority as never } : {}),
    ...(customerType ? { customerType: customerType as never } : {}),
  };
  const [leads, total, companies, contacts, insuranceTypes, leadSources, users] = await Promise.all([
    prisma.lead.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, select: { id: true, leadNumber: true, customerType: true, firstName: true, lastName: true, phone: true, estimatedPremium: true, currency: true, stage: true, priority: true, nextFollowUpAt: true, createdAt: true, company: { select: { name: true } }, contact: { select: { firstName: true, lastName: true } }, insuranceType: { select: { nameEn: true } }, source: { select: { nameEn: true } }, assignedTo: { select: { id: true, displayName: true } } } }),
    prisma.lead.count({ where }),
    prisma.company.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.contact.findMany({ orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true, companyId: true } }),
    prisma.insuranceType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
    prisma.leadSource.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } }),
    prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true, department: true } }),
  ]);
  const permissions = session.user.permissions ?? [];
  const canCreate = permissions.includes("leads.create");
  const canEdit = permissions.includes("leads.edit");
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return <AppShell><div className="space-y-5"><PageHeader title="Leads" subtitle="Real lead records, filters, assignment and stage changes from Neon." />
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5"><form className="grid gap-3 md:grid-cols-4 xl:grid-cols-7"><input name="search" defaultValue={search} placeholder="Search leads" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><select name="stage" defaultValue={stage} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All stages</option>{["NEW","CONTACTED","QUALIFIED","QUOTATION","NEGOTIATION","WON","LOST","ARCHIVED"].map((x)=><option key={x}>{x}</option>)}</select><select name="insuranceTypeId" defaultValue={insuranceTypeId} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All insurance</option>{insuranceTypes.map((x)=><option key={x.id} value={x.id}>{x.nameEn}</option>)}</select><select name="sourceId" defaultValue={sourceId} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All sources</option>{leadSources.map((x)=><option key={x.id} value={x.id}>{x.nameEn}</option>)}</select><select name="assignedToId" defaultValue={assignedToId} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All owners</option>{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select><select name="priority" defaultValue={priority} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">All priorities</option>{["LOW","MEDIUM","HIGH","URGENT"].map((x)=><option key={x}>{x}</option>)}</select><Button variant="gold">Apply</Button></form></section>
    {canCreate && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h2 className="text-lg font-bold">Add lead</h2><form action={createLeadAction} className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-4"><select name="customerType" defaultValue="COMPANY" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="COMPANY">Company</option><option value="INDIVIDUAL">Individual</option></select><input name="firstName" placeholder="First name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><input name="lastName" placeholder="Last name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><select name="companyId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">Company</option>{companies.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select name="contactId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">Contact</option>{contacts.map((c)=><option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}</select>{["phone","secondaryPhone","email","governorate","address"].map((n)=><input key={n} name={n} placeholder={n} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>)}<select name="insuranceTypeId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">Insurance type</option>{insuranceTypes.map((x)=><option key={x.id} value={x.id}>{x.nameEn}</option>)}</select><select name="sourceId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">Lead source</option>{leadSources.map((x)=><option key={x.id} value={x.id}>{x.nameEn}</option>)}</select><select name="assignedToId" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">Assignee</option>{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select><input name="estimatedSumInsured" placeholder="Sum insured" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><input name="estimatedPremium" placeholder="Estimated premium" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><select name="currency" defaultValue="IQD" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option>IQD</option><option>USD</option></select><select name="priority" defaultValue="MEDIUM" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3">{["LOW","MEDIUM","HIGH","URGENT"].map((x)=><option key={x}>{x}</option>)}</select><select name="stage" defaultValue="NEW" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3">{["NEW","CONTACTED","QUALIFIED","QUOTATION","NEGOTIATION"].map((x)=><option key={x}>{x}</option>)}</select><input name="expectedCloseDate" type="date" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><input name="nextFollowUpAt" type="datetime-local" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/><textarea name="description" placeholder="description" className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-4"/><Button variant="gold" className="md:col-span-3 xl:col-span-4">Create lead</Button></form></section>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">{leads.length === 0 ? <EmptyState title="No leads" body="No real leads match your filters or ownership access." /> : <div className="overflow-x-auto"><table className="w-full min-w-[1180px] text-right text-sm"><thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500"><tr>{["Lead","Customer","Contact","Phone","Insurance","Source","Owner","Premium","Stage","Priority","Next","Actions"].map((h)=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{leads.map((l)=><tr key={l.id}><td className="px-4 py-3">{l.leadNumber}<p className="text-xs text-slate-500">{l.createdAt.toLocaleDateString()}</p></td><td className="px-4 py-3">{l.company?.name ?? `${l.firstName ?? ""} ${l.lastName ?? ""}`.trim()}</td><td className="px-4 py-3">{l.contact ? `${l.contact.firstName} ${l.contact.lastName}` : "-"}</td><td className="px-4 py-3">{l.phone ?? "-"}</td><td className="px-4 py-3">{l.insuranceType?.nameEn ?? "-"}</td><td className="px-4 py-3">{l.source?.nameEn ?? "-"}</td><td className="px-4 py-3">{l.assignedTo?.displayName ?? "-"}</td><td className="px-4 py-3">{l.estimatedPremium ? `${l.estimatedPremium.toString()} ${l.currency}` : "-"}</td><td className="px-4 py-3"><Badge>{l.stage}</Badge></td><td className="px-4 py-3"><Badge>{l.priority}</Badge></td><td className="px-4 py-3">{l.nextFollowUpAt?.toLocaleString() ?? "-"}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><Link href={`/leads/${l.id}`}><Button size="sm">View</Button></Link>{canEdit && <form action={changeLeadStageAction} className="flex gap-1"><input type="hidden" name="id" value={l.id}/><select name="stage" defaultValue={l.stage} className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2">{["NEW","CONTACTED","QUALIFIED","QUOTATION","NEGOTIATION","WON","LOST","ARCHIVED"].map((x)=><option key={x}>{x}</option>)}</select><input name="lostReason" placeholder="Lost reason" className="h-9 w-28 rounded-lg border border-slate-200 bg-slate-50 px-2"/><Button size="sm" variant="outline">Stage</Button></form>}{canEdit && <form action={assignLeadAction} className="flex gap-1"><input type="hidden" name="id" value={l.id}/><select name="assignedToId" defaultValue={l.assignedTo?.id ?? ""} className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2">{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select><Button size="sm" variant="outline">Assign</Button></form>}</div></td></tr>)}</tbody></table></div>}</section>
    <div className="flex items-center justify-between"><span className="text-sm text-slate-500">{total} records · page {page} of {totalPages}</span><div className="flex gap-2">{page > 1 && <Link href={`/leads?page=${page - 1}`}><Button variant="outline">Previous</Button></Link>}{page < totalPages && <Link href={`/leads?page=${page + 1}`}><Button variant="outline">Next</Button></Link>}</div></div>
  </div></AppShell>;
}
