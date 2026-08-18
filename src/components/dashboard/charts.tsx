"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const opportunityChart: { month: string; opportunities: number; won: number; lost: number }[] = [];
const insuranceMix: { name: string; value: number }[] = [];

export function OpportunityChart() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <h2 className="font-bold text-[#25364A] dark:text-white">أداء الفرص التأمينية</h2>
      <div className="mt-5 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={opportunityChart}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f8fafc" }} />
            <Legend />
            <Bar dataKey="opportunities" fill="#28394D" radius={[6, 6, 0, 0]} />
            <Bar dataKey="won" fill="#C29B4F" radius={[6, 6, 0, 0]} />
            <Bar dataKey="lost" fill="#B09970" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function InsuranceDistribution() {
  const max = Math.max(...insuranceMix.map((item) => item.value));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/5">
      <h2 className="font-bold text-[#25364A] dark:text-white">توزيع أنواع التأمين</h2>
      <div className="mt-5 space-y-4">
        {insuranceMix.map((item) => (
          <div key={item.name} className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">{item.name}</span>
              <span className="font-semibold">{item.value}</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10">
              <div className="h-full rounded-full bg-[#C29B4F]" style={{ width: `${(item.value / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
