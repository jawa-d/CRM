import { Building2, CalendarDays, ClipboardCheck, FileText, LineChart, ListChecks, ShieldCheck, Users } from "lucide-react";

const modules = [
  ["Companies", "Corporate accounts, contacts, opportunities, account manager, last activity.", Building2],
  ["Opportunities", "Expected premium, probability, close dates, table and pipeline views.", ShieldCheck],
  ["Quotations", "Draft, sent, under review, accepted, rejected, expired quotation states.", FileText],
  ["Follow-ups", "Today, upcoming, overdue, completed with call, WhatsApp, email, meeting.", CalendarDays],
  ["Visit Reports", "Purpose, result, next action, next follow-up, notes in timeline cards.", ClipboardCheck],
  ["Tasks", "My tasks, team tasks, completed tasks with priority and due dates.", ListChecks],
  ["Reports", "Sales performance, conversion, sources, employee and quotation performance.", LineChart],
  ["Users & Permissions", "Role-aware administration surface prepared for future auth.", Users],
] as const;

export function EnterpriseModules() {
  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {modules.map(([title, description, Icon]) => (
        <article key={title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/5">
          <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#28394D]/10 text-[#28394D] dark:text-[#DAD4C8]">
            <Icon className="h-5 w-5" />
          </div>
          <h3 className="font-bold text-[#25364A] dark:text-white">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>
        </article>
      ))}
    </section>
  );
}
