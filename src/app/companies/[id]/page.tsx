import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/crm/crm-pages";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { archiveCompanyAction, updateCompanyAction } from "../actions";

export default async function Page({ params }: PageProps<"/companies/[id]">) {
  const session = await requirePermission("companies.view");
  const { id } = await params;
  const [company, users] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      select: {
        id: true, companyCode: true, name: true, nameEn: true, industry: true, companySize: true, website: true, email: true, phone: true, secondaryPhone: true, governorate: true, address: true, status: true, accountManagerId: true, archivedAt: true,
        accountManager: { select: { displayName: true } },
        contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }], take: 20, select: { id: true, firstName: true, lastName: true, jobTitle: true, phone: true, email: true, isPrimary: true } },
        leads: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, leadNumber: true, stage: true, insuranceType: { select: { nameEn: true } }, assignedTo: { select: { displayName: true } } } },
        activities: { orderBy: { createdAt: "desc" }, take: 10, select: { id: true, title: true, createdAt: true, user: { select: { displayName: true } } } },
      },
    }),
    prisma.user.findMany({ where: { status: "ACTIVE" }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
  ]);
  if (!company) notFound();
  const permissions = session.user.permissions ?? [];
  const canEdit = permissions.includes("companies.edit");
  const canArchive = permissions.includes("companies.archive");

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader title={company.name} subtitle={`${company.companyCode} · ${company.status}`} />
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
              <h2 className="text-lg font-bold">Company information</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {[
                  ["English", company.nameEn], ["Industry", company.industry], ["Size", company.companySize],
                  ["Phone", company.phone], ["Secondary", company.secondaryPhone], ["Email", company.email],
                  ["Website", company.website], ["Governorate", company.governorate], ["Manager", company.accountManager?.displayName],
                ].map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-400">{k}</p><p className="mt-1 font-semibold">{v ?? "-"}</p></div>)}
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-400">Address</p><p>{company.address ?? "-"}</p></div>
            </div>
            {canEdit && (
              <form action={updateCompanyAction} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
                <h2 className="text-lg font-bold">Edit company</h2><input type="hidden" name="id" value={company.id}/>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <input name="name" required defaultValue={company.name} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="nameEn" defaultValue={company.nameEn ?? ""} placeholder="English name" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="industry" defaultValue={company.industry ?? ""} placeholder="Industry" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="companySize" defaultValue={company.companySize ?? ""} placeholder="Company size" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="phone" defaultValue={company.phone ?? ""} placeholder="Phone" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="secondaryPhone" defaultValue={company.secondaryPhone ?? ""} placeholder="Secondary phone" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="email" defaultValue={company.email ?? ""} placeholder="Email" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="website" defaultValue={company.website ?? ""} placeholder="Website" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <input name="governorate" defaultValue={company.governorate ?? ""} placeholder="Governorate" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"/>
                  <select name="accountManagerId" defaultValue={company.accountManagerId ?? ""} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"><option value="">No manager</option>{users.map((u)=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select>
                  <select name="status" defaultValue={company.status} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3">{["ACTIVE","INACTIVE","STRATEGIC","ARCHIVED"].map((x)=><option key={x}>{x}</option>)}</select>
                  <textarea name="address" defaultValue={company.address ?? ""} className="min-h-24 rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3"/>
                </div><Button variant="gold" className="mt-4">Save company</Button>
              </form>
            )}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h2 className="text-lg font-bold">Contacts</h2>{company.contacts.length ? <div className="mt-3 grid gap-2">{company.contacts.map((c)=><Link key={c.id} href={`/contacts/${c.id}`} className="rounded-xl bg-slate-50 p-3"><b>{c.firstName} {c.lastName}</b> {c.isPrimary && <Badge>Primary</Badge>}<p className="text-sm text-slate-500">{c.jobTitle ?? "-"} · {c.phone ?? c.email ?? "-"}</p></Link>)}</div> : <EmptyState title="No contacts" body="No real contacts are linked to this company." />}</section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h2 className="text-lg font-bold">Leads</h2>{company.leads.length ? <div className="mt-3 grid gap-2">{company.leads.map((l)=><Link key={l.id} href={`/leads/${l.id}`} className="rounded-xl bg-slate-50 p-3"><b>{l.leadNumber}</b><p className="text-sm text-slate-500">{l.insuranceType?.nameEn ?? "-"} · {l.assignedTo?.displayName ?? "-"}</p></Link>)}</div> : <EmptyState title="No leads" body="No real leads are linked to this company." />}</section>
          </section>
          <aside className="space-y-4"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><Badge>{company.status}</Badge>{canArchive && company.status !== "ARCHIVED" && <form action={archiveCompanyAction} className="mt-4"><input type="hidden" name="id" value={company.id}/><Button variant="outline">Archive company</Button></form>}</div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h2 className="font-bold">Recent activity</h2>{company.activities.length ? company.activities.map((a)=><p key={a.id} className="mt-3 text-sm">{a.title}<br/><span className="text-slate-500">{a.createdAt.toLocaleString()} · {a.user?.displayName ?? "System"}</span></p>) : <p className="mt-3 text-sm text-slate-500">No real activity yet.</p>}</div></aside>
        </div>
      </div>
    </AppShell>
  );
}
