import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { assignedOwnershipWhere, customerScopedWhere, leadOwnershipWhere } from "@/lib/crm/permissions";

export async function GET(request: NextRequest) {
  const session = await requireAuth();
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ groups: [] });
  const contains = { contains: q, mode: "insensitive" as Prisma.QueryMode };
  const [companies, contacts, leads, opportunities, quotations] = await Promise.all([
    prisma.company.findMany({ where: { OR: [{ name: contains }, { phone: contains }, { email: contains }] }, take: 5, select: { id: true, name: true, phone: true } }),
    prisma.contact.findMany({ where: { OR: [{ firstName: contains }, { lastName: contains }, { phone: contains }, { email: contains }, { company: { name: contains } }] }, take: 5, select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } } }),
    prisma.lead.findMany({ where: { ...leadOwnershipWhere(session), OR: [{ leadNumber: contains }, { firstName: contains }, { lastName: contains }, { phone: contains }, { company: { name: contains } }] }, take: 5, select: { id: true, leadNumber: true, company: { select: { name: true } } } }),
    prisma.opportunity.findMany({ where: { ...assignedOwnershipWhere(session), OR: [{ opportunityNumber: contains }, { name: contains }, { company: { name: contains } }] }, take: 5, select: { id: true, opportunityNumber: true, name: true } }),
    prisma.quotation.findMany({ where: { ...customerScopedWhere(session), OR: [{ quotationNumber: contains }, { company: { name: contains } }, { opportunity: { name: contains } }] }, take: 5, select: { id: true, quotationNumber: true, status: true } }),
  ]);
  return NextResponse.json({
    groups: [
      { label: "Companies", items: companies.map((item) => ({ title: item.name, subtitle: item.phone, href: `/companies/${item.id}` })) },
      { label: "Contacts", items: contacts.map((item) => ({ title: `${item.firstName} ${item.lastName}`, subtitle: item.company?.name, href: `/contacts/${item.id}` })) },
      { label: "Leads", items: leads.map((item) => ({ title: item.leadNumber, subtitle: item.company?.name, href: `/leads/${item.id}` })) },
      { label: "Opportunities", items: opportunities.map((item) => ({ title: item.opportunityNumber, subtitle: item.name, href: `/opportunities/${item.id}` })) },
      { label: "Quotations", items: quotations.map((item) => ({ title: item.quotationNumber, subtitle: item.status, href: `/quotations/${item.id}` })) },
    ].filter((group) => group.items.length > 0),
  });
}
