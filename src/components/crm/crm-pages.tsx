"use client";

import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import {
  Archive, ArrowLeft, Bell, Building2, CalendarClock, Check, CircleAlert, ClipboardCheck, Download,
  Edit, Eye, FileText, Filter, Globe2, KanbanSquare, Lock, Mail, MoreHorizontal, Phone, Plus,
  Printer, RefreshCcw, Search, ShieldCheck, User, UsersRound, X
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoginForm } from "@/components/auth/login-form";
import { cn, formatCurrency } from "@/lib/utils";

type Row = Record<string, string | number>;
type ModuleKey = "leads" | "companies" | "contacts" | "opportunities" | "quotations" | "follow-ups" | "visits" | "tasks" | "users";

const stages = ["NEW", "CONTACTED", "QUALIFIED", "QUOTATION", "NEGOTIATION", "WON", "LOST"];
const emptyRows: Row[] = [];
const companies = emptyRows;
const contacts = emptyRows;
const employees: string[] = [];
const followups = emptyRows;
const insuranceMix: { name: string; value: number }[] = [];
const kpis: { label: string; value: string; change: string; hint: string; tone: string }[] = [];
const leads = emptyRows;
const notifications: { group: string; title: string; body: string; read: boolean }[] = [];
const opportunities = emptyRows;
const pipeline: { stage: string; items: Row[] }[] = stages.map((stage) => ({ stage, items: [] }));
const quotations = emptyRows;
const sourceMix: { name: string; value: number }[] = [];
const tasks = emptyRows;
const timeline: { title: string; employee: string; date: string; time: string; description: string }[] = [];
const users = emptyRows;
const visits = emptyRows;

function ActionButton({ children, message = "تم تنفيذ الإجراء بصريًا", confirm, className, variant = "outline", size }: { children: ReactNode; message?: string; confirm?: boolean; className?: string; variant?: "primary" | "ghost" | "outline" | "gold"; size?: "sm" | "md" | "icon" }) {
  const [toast, setToast] = useState("");
  const [dialog, setDialog] = useState(false);
  const showToast = () => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };
  return (
    <>
      <Button className={className} variant={variant} size={size} onClick={() => confirm ? setDialog(true) : showToast()}>{children}</Button>
      {toast && <div role="status" className="fixed bottom-4 left-4 z-[70] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold shadow-xl dark:border-white/10 dark:bg-[#172233]">{toast}</div>}
      {dialog && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#172233]">
            <h3 className="text-lg font-bold text-[#25364A] dark:text-white">تأكيد الإجراء</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">هذا إجراء واجهة فقط الآن، وسيتم ربطه بالصلاحيات والبيانات لاحقًا.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDialog(false)}>إلغاء</Button>
              <Button variant="gold" onClick={() => { setDialog(false); showToast(); }}>تأكيد</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const moduleConfig: Record<ModuleKey, { title: string; subtitle: string; icon: typeof User; href: string; rows: Row[]; columns: string[]; kpis: string[]; action: string }> = {
  leads: { title: "العملاء المحتملون", subtitle: "إدارة العملاء المحتملين من أول تواصل حتى الإغلاق", icon: KanbanSquare, href: "/leads", rows: leads, columns: ["id", "company", "contact", "phone", "type", "source", "owner", "value", "status", "next", "created"], kpis: ["0 عميل", "0 تم التواصل", "0 عرض سعر", "0% تحويل"], action: "إضافة عميل محتمل" },
  companies: { title: "الشركات", subtitle: "ملفات B2B للشركات والفرص وجهات الاتصال", icon: Building2, href: "/companies", rows: companies, columns: ["name", "industry", "contact", "phone", "opportunities", "value", "manager", "last", "status"], kpis: ["3 شركات", "9 فرص نشطة", "1,261,000 IQD قيمة", "2 هذا الشهر"], action: "إضافة شركة" },
  contacts: { title: "جهات الاتصال", subtitle: "دليل الأشخاص وصناع القرار وسجل التواصل", icon: UsersRound, href: "/contacts", rows: contacts, columns: ["name", "title", "company", "phone", "whatsapp", "email", "department", "last", "owner"], kpis: ["24 جهة", "8 إدارات", "14 تواصل حديث", "5 مدراء قرار"], action: "إضافة جهة اتصال" },
  opportunities: { title: "الفرص التأمينية", subtitle: "متابعة قيمة الفرص واحتمالية الإغلاق حسب المرحلة", icon: ShieldCheck, href: "/opportunities", rows: opportunities, columns: ["id", "name", "company", "type", "stage", "sum", "premium", "probability", "close", "owner", "last"], kpis: ["31 فرصة مفتوحة", "2,875,000 IQD Pipeline", "745,000 IQD إيراد متوقع", "12 تغلق هذا الشهر"], action: "إضافة فرصة" },
  quotations: { title: "عروض الأسعار", subtitle: "إدارة المسودات والعروض المرسلة والمنتهية", icon: FileText, href: "/quotations", rows: quotations, columns: ["id", "customer", "type", "sum", "premium", "discount", "final", "created", "valid", "by", "status"], kpis: ["12 Draft", "24 Sent", "9 Under Review", "18 Accepted"], action: "إنشاء عرض سعر" },
  "follow-ups": { title: "المتابعات", subtitle: "مركز إنتاجية للاتصالات والاجتماعات والزيارات", icon: CalendarClock, href: "/follow-ups", rows: followups, columns: ["customer", "company", "opportunity", "type", "time", "owner", "priority", "notes"], kpis: ["14 اليوم", "27 القادمة", "5 متأخرة", "61 مكتملة"], action: "إضافة متابعة" },
  visits: { title: "تقارير الزيارات", subtitle: "تسجيل الزيارات الميدانية ومتطلبات العميل والخطوة التالية", icon: ClipboardCheck, href: "/visits", rows: visits, columns: ["id", "company", "contact", "owner", "date", "start", "purpose", "result", "next", "followup"], kpis: ["8 زيارات", "5 نتائج إيجابية", "3 زيارات قادمة", "2 تحتاج متابعة"], action: "إضافة زيارة" },
  tasks: { title: "المهام", subtitle: "إدارة مهام المبيعات الفردية والجماعية", icon: Check, href: "/tasks", rows: tasks, columns: ["title", "customer", "opportunity", "assigned", "due", "priority", "status"], kpis: ["12 My Tasks", "34 Team Tasks", "17 Completed", "4 Urgent"], action: "إضافة مهمة" },
  users: { title: "المستخدمون", subtitle: "إدارة الموظفين والصلاحيات المرئية بدون مصادقة فعلية", icon: User, href: "/users", rows: users, columns: ["employee", "department", "role", "email", "status", "login", "created"], kpis: ["18 موظف", "5 أقسام", "6 أدوار", "15 نشط"], action: "إضافة مستخدم" },
};

function valueText(value: string | number) {
  return typeof value === "number" && value > 10000 ? formatCurrency(value) : String(value);
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: string }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-normal text-[#9a7431]">Takaful Sales CRM</p>
        <h1 className="mt-2 text-2xl font-bold text-[#25364A] dark:text-white sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-500 dark:text-slate-300">{subtitle}</p>
      </div>
      {action && <ActionButton variant="gold" message={`${action} - واجهة جاهزة للربط`}><Plus className="h-4 w-4" />{action}</ActionButton>}
    </section>
  );
}

export function KpiStrip({ items }: { items: string[] }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map((item) => <div key={item} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5"><p className="text-sm font-semibold text-slate-500 dark:text-slate-300">{item}</p><p className="mt-2 text-xs font-bold text-emerald-600">+12.4% vs previous month</p></div>)}</div>;
}

export function DataTable({ rows, columns, hrefBase }: { rows: Row[]; columns: string[]; hrefBase?: string }) {
  if (!rows.length) return <EmptyState title="لا توجد بيانات" body="ابدأ بإضافة سجل جديد أو جرّب تغيير التصفية." />;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] text-right text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 dark:bg-white/5 dark:text-slate-300">
            <tr>{columns.map((col) => <th key={col} className="px-4 py-3">{col}</th>)}<th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/10">
            {rows.map((row, index) => <tr key={String(row.id ?? index)} className="hover:bg-slate-50/80 dark:hover:bg-white/5">{columns.map((col) => <td key={col} className="max-w-[240px] truncate px-4 py-3 text-slate-700 dark:text-slate-200">{["status", "stage", "priority"].includes(col) ? <Badge>{String(row[col])}</Badge> : valueText(row[col] ?? "-")}</td>)}<td className="px-4 py-3"><RowActions href={hrefBase ? `${hrefBase}/${row.id ?? index}` : undefined} /></td></tr>)}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 p-3 lg:hidden">
        {rows.map((row, index) => <article key={String(row.id ?? index)} className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><div className="flex items-start justify-between gap-3"><div><p className="font-bold text-[#25364A] dark:text-white">{String(row.name ?? row.company ?? row.title ?? row.id)}</p><p className="mt-1 text-sm text-slate-500">{String(row.type ?? row.industry ?? row.opportunity ?? row.role ?? "")}</p></div><RowActions href={hrefBase ? `${hrefBase}/${row.id ?? index}` : undefined} /></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">{columns.slice(0, 6).map((col) => <span key={col}>{col}: <b className="text-slate-700 dark:text-slate-200">{valueText(row[col] ?? "-")}</b></span>)}</div></article>)}
      </div>
    </div>
  );
}

function RowActions({ href }: { href?: string }) {
  const [open, setOpen] = useState(false);
  const items = ["View", "Edit", "Add Follow-up", "Create Opportunity", "Create Quotation", "Change Owner", "Mark Won", "Mark Lost", "Archive"];
  return <div className="relative inline-flex"><Button aria-label="Open row actions" size="icon" variant="ghost" onClick={() => setOpen(!open)}><MoreHorizontal className="h-4 w-4" /></Button>{open && <div role="menu" className="absolute left-0 top-11 z-20 w-52 rounded-xl border border-slate-200 bg-white p-2 text-sm shadow-xl dark:border-white/10 dark:bg-[#172233]">{items.map((item, i) => href && i === 0 ? <Link role="menuitem" key={item} className="block rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-white/10" href={href}>{item}</Link> : <ActionButton key={item} variant="ghost" className="h-auto w-full justify-start rounded-lg px-3 py-2" confirm={["Mark Won", "Mark Lost", "Archive"].includes(item)} message={`${item} - تم تنفيذ الإجراء بصريًا`}>{item}</ActionButton>)}</div>}</div>;
}

export function ModulePage({ type }: { type: ModuleKey }) {
  const cfg = moduleConfig[type];
  const [view, setView] = useState("table");
  return <div className="space-y-5"><PageHeader title={cfg.title} subtitle={cfg.subtitle} action={cfg.action} /><KpiStrip items={cfg.kpis} /><Toolbar view={view} setView={setView} /><Tabs items={type === "tasks" ? ["My Tasks", "Team Tasks", "Completed"] : type === "follow-ups" ? ["اليوم", "القادمة", "متأخرة", "مكتملة"] : stages} />{view === "kanban" || type === "opportunities" ? <PipelineBoard /> : <DataTable rows={cfg.rows} columns={cfg.columns} hrefBase={cfg.href} />}</div>;
}

export function DashboardPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="لوحة التحكم" subtitle="نظرة شاملة على أداء المبيعات والفرص التأمينية" action="إضافة سريع" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">{kpi.label}</p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <b className="text-2xl text-[#25364A] dark:text-white">{kpi.value}</b>
              <span className={cn("rounded-full px-2 py-1 text-xs font-bold", kpi.change.startsWith("+") ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>{kpi.change}</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">{kpi.hint}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
          <h2 className="mb-4 text-lg font-bold text-[#25364A] dark:text-white">Sales Funnel</h2>
          <div className="space-y-3">{["New Lead", "Contacted", "Qualified", "Quotation", "Negotiation", "Won"].map((stage) => <div key={stage} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 text-sm"><span>{stage}</span><span className="h-3 rounded-full bg-slate-100 dark:bg-white/10"><span className="block h-3 rounded-full bg-[#C29B4F]" style={{ width: "0%" }} /></span><b>0</b></div>)}</div>
        </section>
      <ChartBars title="Monthly Performance" data={[]} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartBars title="Opportunities by Insurance Type" data={insuranceMix} />
        <ChartBars title="Lead Sources" data={sourceMix} />
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
          <h2 className="mb-4 text-lg font-bold">Today Follow-ups</h2>
          {followups.map((item) => <div key={item.id} className="mb-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5"><b>{item.company}</b><p className="text-sm text-slate-500">{item.type} · {item.time} · {item.owner}</p></div>)}
        </section>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="xl:col-span-2"><DataTable rows={leads.slice(0, 4)} columns={["id", "company", "contact", "phone", "type", "source", "owner", "value", "status"]} hrefBase="/leads" /></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">
          <h2 className="mb-4 text-lg font-bold">Sales Team Performance</h2>
          {employees.map((employee) => <div key={employee} className="mb-3 flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-white/5"><span>{employee}</span><b>0%</b></div>)}
        </section>
      </div>
    </div>
  );
}

function Toolbar({ view, setView }: { view: string; setView: (v: string) => void }) {
  return <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5 md:flex-row md:items-center"><div className="relative flex-1"><Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" /><input className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-10 pl-3 text-sm outline-none focus:border-[#C29B4F] dark:border-white/10 dark:bg-white/5" placeholder="بحث عن عميل، شركة، هاتف أو عرض..." /></div><ActionButton message="تم فتح خيارات التصفية بصريًا"><Filter className="h-4 w-4" />تصفية</ActionButton><ActionButton message="تم تجهيز ملف التصدير بصريًا"><Download className="h-4 w-4" />تصدير</ActionButton><div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-white/10"><button onClick={() => setView("table")} className={cn("rounded-lg px-3 py-2 text-sm font-bold", view === "table" && "bg-white shadow-sm dark:bg-[#25364A]")}>Table</button><button onClick={() => setView("kanban")} className={cn("rounded-lg px-3 py-2 text-sm font-bold", view === "kanban" && "bg-white shadow-sm dark:bg-[#25364A]")}>Kanban</button></div></div>;
}

function Tabs({ items }: { items: string[] }) {
  const [active, setActive] = useState(items[0]);
  return <div className="flex gap-2 overflow-x-auto pb-1">{items.map((item) => <button key={item} onClick={() => setActive(item)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", active === item ? "bg-[#28394D] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-white/5 dark:text-slate-200 dark:ring-white/10")}>{item}</button>)}</div>;
}

export function PipelineBoard() {
  return <div className="flex gap-3 overflow-x-auto pb-3">{pipeline.map((column) => <section key={column.stage} className="w-80 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5"><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{column.stage}</h3><span className="rounded-full bg-white px-2 py-1 text-xs font-bold dark:bg-white/10">{column.items.length}</span></div><div className="space-y-3">{column.items.map((item) => <article draggable key={item.id} className="cursor-grab rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#172233]"><p className="font-bold text-[#25364A] dark:text-white">{item.company}</p><p className="mt-1 text-sm text-slate-500">{item.name}</p><div className="mt-3 flex items-center justify-between text-xs"><Badge>{item.type}</Badge><b>{formatCurrency(Number(item.value ?? 0))}</b></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500"><span>{item.priority}</span><span>{item.owner}</span><span>{item.source}</span><span>{item.next}</span></div></article>)}</div></section>)}</div>;
}

export function DetailPage({ kind, id }: { kind: "lead" | "company" | "contact" | "opportunity" | "quotation" | "visit"; id: string }) {
  const item = useMemo(() => {
    const maps = { lead: leads, company: companies, contact: contacts, opportunity: opportunities, quotation: quotations, visit: visits };
    return maps[kind].find((row) => String(row.id) === id) ?? maps[kind][0];
  }, [kind, id]) as Row;
  const title = String(item.name ?? item.company ?? item.customer ?? item.id);
  return <div className="space-y-5"><PageHeader title={title} subtitle={`${kind.toUpperCase()} ${item.id ?? id} · ${String(item.status ?? item.stage ?? item.result ?? "Active")}`} action="تعديل" /><div className="grid gap-4 xl:grid-cols-[1fr_360px]"><section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5"><QuickActions /><Tabs items={["Overview", "Timeline", "Follow-ups", "Opportunities", "Quotations", "Visits", "Documents", "Notes"]} /><InfoGrid item={item} /><Timeline /></section><aside className="space-y-4"><SummaryCard item={item} /><NotesCard /></aside></div></div>;
}

function QuickActions() {
  return <div className="flex flex-wrap gap-2">{[[Phone, "Call"], [Globe2, "WhatsApp"], [Mail, "Email"], [CalendarClock, "Follow-up"], [ClipboardCheck, "Visit"], [FileText, "Quotation"], [Edit, "Edit"], [MoreHorizontal, "More"]].map(([Icon, label]) => <ActionButton key={String(label)} variant="outline" size="sm" message={`${String(label)} - إجراء واجهة فقط`}><Icon className="h-4 w-4" />{String(label)}</ActionButton>)}</div>;
}

function InfoGrid({ item }: { item: Row }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(item).map(([key, value]) => <div key={key} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-xs font-bold uppercase text-slate-400">{key}</p><p className="mt-1 font-semibold">{valueText(value)}</p></div>)}</div>;
}

function Timeline() {
  return <div className="space-y-3">{timeline.map((item) => <div key={item.title} className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><div className="flex items-start justify-between gap-3"><b>{item.title}</b><span className="text-xs text-slate-500">{item.date} · {item.time}</span></div><p className="mt-1 text-sm text-slate-500">{item.employee}</p><p className="mt-2 text-sm leading-6">{item.description}</p></div>)}</div>;
}

function SummaryCard({ item }: { item: Row }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5"><h3 className="font-bold text-[#25364A] dark:text-white">Executive Summary</h3><InfoGrid item={item} /></div>;
}

function NotesCard() {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5"><h3 className="font-bold">Notes</h3><p className="mt-3 text-sm text-slate-500">No notes are loaded in this legacy view.</p></div>;
}

export function LeadFormPage() {
  return <FormPage title="إضافة / تعديل عميل محتمل" sections={[["Customer Information", ["Customer Type", "Name", "Company", "Contact Person", "Phone", "Secondary Phone", "Email", "Governorate", "Address"]], ["Insurance Requirement", ["Insurance Type", "Estimated Sum Insured", "Estimated Premium", "Description"]], ["Sales Information", ["Lead Source", "Assigned Employee", "Priority", "Expected Close Date", "Next Follow-up"]], ["Notes", ["Large notes field"]]]} buttons={["حفظ العميل المحتمل", "حفظ وإضافة متابعة", "إلغاء"]} />;
}

export function QuotationFormPage() {
  return <div className="grid gap-5 xl:grid-cols-[1fr_360px]"><FormPage title="إنشاء عرض سعر" sections={[["Customer", ["Customer", "Insurance Type"]], ["Coverage", ["Coverage", "Sum Insured", "Premium", "Discount", "Final Premium"]], ["Terms", ["Terms", "Conditions", "Notes", "Validity", "Attachments"]]]} buttons={["Save Draft", "Preview", "Generate PDF", "Send"]} compact /><aside className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5"><h3 className="font-bold">Quotation Summary</h3>{["Customer", "Insurance", "Sum Insured", "Premium", "Discount", "Final Premium", "Validity"].map((x) => <div key={x} className="mt-3 flex justify-between text-sm"><span className="text-slate-500">{x}</span><b>{x.includes("Premium") || x.includes("Sum") ? "125,000 IQD" : "-"}</b></div>)}</aside></div>;
}

function FormPage({ title, sections, buttons, compact }: { title: string; sections: [string, string[]][]; buttons: string[]; compact?: boolean }) {
  return <div className="space-y-5"><PageHeader title={title} subtitle="نموذج واجهة أمامية فقط، جاهز للربط لاحقًا." /> <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5">{sections.map(([heading, fields]) => <fieldset key={heading} className="mb-6"><legend className="mb-3 text-lg font-bold text-[#25364A] dark:text-white">{heading}</legend><div className={cn("grid gap-3", compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3")}>{fields.map((field) => <label key={field} className={cn("space-y-1 text-sm font-semibold text-slate-600 dark:text-slate-300", field.includes("notes") || field === "Description" || field === "Address" || field === "Terms" || field === "Conditions" ? "md:col-span-2 xl:col-span-3" : "")}>{field}<span className="text-[#C29B4F]"> *</span>{field.includes("notes") || field === "Description" || field === "Address" || field === "Terms" || field === "Conditions" ? <textarea className="min-h-28 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 outline-none focus:border-[#C29B4F] dark:border-white/10 dark:bg-white/5" placeholder={`${field}...`} /> : <input className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F] dark:border-white/10 dark:bg-white/5" placeholder={field} />}</label>)}</div></fieldset>)}<div className="flex flex-wrap gap-2">{buttons.map((button, index) => <ActionButton key={button} variant={index === 0 ? "gold" : "outline"} message={`${button} - تم تنفيذ الإجراء بصريًا`}>{button}</ActionButton>)}</div></section></div>;
}

export function ReportsPage() {
  const reports = ["Sales Overview", "Lead Conversion", "Lead Sources", "Opportunity Performance", "Insurance Type Performance", "Quotation Performance", "Employee Performance", "Won / Lost Analysis", "Follow-up Performance", "Company Visits", "Monthly Performance"];
  const [activeReport, setActiveReport] = useState(reports[0]);
  return <div className="space-y-5"><PageHeader title="التقارير" subtitle="واجهة تنفيذية بتصفية وتقارير مرحلية بدون ربط بيانات فعلي." /><Toolbar view="table" setView={() => {}} /><div className="grid gap-4 lg:grid-cols-[280px_1fr]"><nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5 lg:block lg:space-y-2">{reports.map((r) => <button key={r} onClick={() => setActiveReport(r)} className={cn("shrink-0 rounded-xl px-3 py-2 text-sm font-bold lg:w-full lg:text-right", activeReport === r ? "bg-[#28394D] text-white" : "hover:bg-slate-100 dark:hover:bg-white/10")}>{r}</button>)}</nav><section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/5"><h2 className="mb-4 text-lg font-bold">{activeReport}</h2><KpiStrip items={["Revenue 745,000 IQD", "Conversion 13.1%", "Won 24", "Lost 9"]} /><div className="mt-5 grid gap-4 lg:grid-cols-2"><ChartBars title="Lead Sources" data={sourceMix} /><ChartBars title="Insurance Types" data={insuranceMix} /></div><div className="mt-5 flex flex-wrap gap-2"><ActionButton><Download className="h-4 w-4" />Export Excel</ActionButton><ActionButton><FileText className="h-4 w-4" />Export PDF</ActionButton><ActionButton><Printer className="h-4 w-4" />Print</ActionButton></div></section></div></div>;
}

export function ChartBars({ title, data }: { title: string; data: { name: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <div className="rounded-2xl border border-slate-200 p-4 dark:border-white/10"><h3 className="mb-4 font-bold">{title}</h3>{data.map((d) => <div key={d.name} className="mb-3 grid grid-cols-[120px_1fr_40px] items-center gap-3 text-sm"><span className="truncate">{d.name}</span><span className="h-2 rounded-full bg-slate-100 dark:bg-white/10"><span className="block h-2 rounded-full bg-[#C29B4F]" style={{ width: `${(d.value / max) * 100}%` }} /></span><b>{d.value}</b></div>)}</div>;
}

export function RolesPage() {
  const modules = ["Dashboard", "Leads", "Companies", "Contacts", "Opportunities", "Quotations", "Follow-ups", "Visits", "Reports", "Users", "Settings"];
  const roles = ["Super Admin", "Management", "Sales Manager", "Sales Employee", "Production", "Read Only"];
  return <div className="space-y-5"><PageHeader title="الأدوار والصلاحيات" subtitle="صلاحيات مؤسسية منظمة حسب الدور والوحدة بدون جدار مربعات مربك." /><div className="grid gap-4 lg:grid-cols-[260px_1fr]"><div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5">{roles.map((role, i) => <button key={role} className={cn("mb-2 w-full rounded-xl px-3 py-3 text-right text-sm font-bold", i === 0 ? "bg-[#28394D] text-white" : "bg-slate-50 dark:bg-white/5")}>{role}</button>)}</div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{modules.map((m) => <div key={m} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5"><h3 className="font-bold">{m}</h3><div className="mt-3 grid grid-cols-2 gap-2">{["View", "Create", "Edit", "Delete", "Export", "Approve"].map((p, i) => <label key={p} className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked={i < 3} />{p}</label>)}</div></div>)}</div></div></div>;
}

export function SettingsPage() {
  const sections = ["General", "Company Information", "CRM Settings", "Lead Sources", "Insurance Types", "Opportunity Stages", "Quotation Settings", "Notification Settings", "Appearance", "Language", "Users & Permissions", "Audit Log Placeholder"];
  const [activeSection, setActiveSection] = useState(sections[0]);
  return <div className="space-y-5"><PageHeader title="الإعدادات" subtitle="تنظيم الإعدادات في أقسام واضحة بدل صفحة واحدة ضخمة." /><div className="grid gap-4 lg:grid-cols-[280px_1fr]"><nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5 lg:block">{sections.map((section) => <button key={section} onClick={() => setActiveSection(section)} className={cn("shrink-0 rounded-xl px-3 py-2 text-sm font-bold lg:mb-2 lg:w-full lg:text-right", activeSection === section ? "bg-[#28394D] text-white" : "hover:bg-slate-100 dark:hover:bg-white/10")}>{section}</button>)}</nav><FormPage title={activeSection} sections={[["Company Identity", ["Company Name", "Primary Currency", "Default Language", "Timezone"]], ["CRM Defaults", ["Default Lead Owner", "Default Stage", "Quotation Validity", "Audit Log Placeholder"]]]} buttons={["Save Settings"]} compact /></div></div>;
}

export function NotificationsPage() {
  return <div className="space-y-5"><PageHeader title="مركز الإشعارات" subtitle="تنبيهات المتابعات والعروض وتغييرات المراحل." action="Mark all as read" />{["Today", "Yesterday", "Earlier"].map((group) => <section key={group} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5"><h2 className="mb-3 font-bold">{group}</h2>{notifications.filter((n) => n.group === group).map((n) => <div key={n.title} className="flex items-start gap-3 rounded-xl p-3 hover:bg-slate-50 dark:hover:bg-white/5"><Bell className={cn("mt-1 h-5 w-5", n.read ? "text-slate-400" : "text-[#C29B4F]")} /><div><b>{n.title}</b><p className="text-sm text-slate-500">{n.body}</p></div></div>)}</section>)}</div>;
}

export function ProfilePage() {
  return <div className="space-y-5"><PageHeader title="الملف الشخصي" subtitle="معلومات المستخدم والتفضيلات الشخصية." /><div className="grid gap-4 xl:grid-cols-[320px_1fr]"><aside className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-white/10 dark:bg-white/5"><div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#28394D] text-2xl font-bold text-[#C29B4F]">JH</div><h2 className="mt-4 text-xl font-bold">Jawad Kadhim Hadi</h2><p className="text-sm text-slate-500">IT Department · Super Admin</p></aside><FormPage title="Profile Preferences" sections={[["Personal Information", ["Full Name", "Email", "Phone"]], ["Work Information", ["Department", "Role", "Manager"]], ["Language", ["Arabic / English"]], ["Appearance", ["Light / Dark"]], ["Notification Preferences", ["Email", "WhatsApp", "System"]], ["Security Placeholder", ["Password", "Two-factor placeholder"]]]} buttons={["Save Profile"]} compact /></div></div>;
}

export function ErrorStatePage({ type }: { type: "404" | "error" | "permission" | "connection" | "failed" }) {
  const map = { "404": ["404", "الصفحة غير موجودة", Eye], error: ["Generic Error", "حدث خطأ غير متوقع", CircleAlert], permission: ["No Permission", "لا تملك صلاحية الوصول", Lock], connection: ["Connection Error", "تعذر الاتصال بالخدمة", RefreshCcw], failed: ["Failed to Load Data", "فشل تحميل البيانات", X] } as const;
  const [code, title, Icon] = map[type];
  return <div className="grid min-h-[70vh] place-items-center"><section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-white/5"><Icon className="mx-auto h-12 w-12 text-[#C29B4F]" /><p className="mt-4 text-sm font-bold text-slate-400">{code}</p><h1 className="mt-2 text-2xl font-bold text-[#25364A] dark:text-white">{title}</h1><p className="mt-2 text-sm leading-7 text-slate-500">واجهة حالة جاهزة للاستخدام مع بيانات حقيقية لاحقًا.</p><div className="mt-5 flex justify-center gap-2"><Button><RefreshCcw className="h-4 w-4" />Retry</Button><Link href="/dashboard"><Button variant="outline"><ArrowLeft className="h-4 w-4" />Dashboard</Button></Link></div></section></div>;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-white/10 dark:bg-white/5"><Archive className="mx-auto h-10 w-10 text-[#C29B4F]" /><h3 className="mt-3 text-lg font-bold">{title}</h3><p className="mt-2 text-sm text-slate-500">{body}</p><ActionButton className="mt-4" variant="gold"><Plus className="h-4 w-4" />إضافة سجل</ActionButton></div>;
}

export function SkeletonPage() {
  return <div className="space-y-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-white/10" />)}</div>;
}

export function LoginPage({ forgot }: { forgot?: boolean }) {
  return <main dir="rtl" className="grid min-h-screen place-items-center bg-[#F7F8FA] p-4"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="mb-6 text-center"><div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#28394D] text-xl font-bold text-[#C29B4F]">TI</div><h1 className="mt-4 text-2xl font-bold text-[#25364A]">Takaful Sales CRM</h1><p className="text-sm text-slate-500">تكافل العراق للتأمين التكافلي الإسلامي</p></div>{forgot ? <div className="rounded-xl border border-[#DAD4C8] bg-[#FAFAFA] p-4 text-sm leading-7 text-slate-600">استعادة كلمة المرور بالبريد غير مفعلة بعد. يرجى التواصل مع مسؤول النظام أو قسم IT لإعادة تعيين كلمة المرور بشكل آمن.</div> : <LoginForm />}</section></main>;
}
