"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { nextBusinessNumber } from "@/lib/crm/business-sequence";
import { requireOpportunityAccess } from "@/lib/crm/permissions";

const schema = z.object({
  id: z.string().optional(),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  opportunityId: z.string().optional().or(z.literal("")),
  employeeId: z.string().optional().or(z.literal("")),
  visitDate: z.string().min(1),
  purpose: z.string().trim().min(2).max(300),
  discussion: z.string().trim().max(4000).optional(),
  customerRequirements: z.string().trim().max(4000).optional(),
  result: z.string().trim().max(1000).optional(),
  nextAction: z.string().trim().max(1000).optional(),
  nextFollowUpAt: z.string().optional(),
  notes: z.string().trim().max(4000).optional(),
});

async function validateRefs(data: z.infer<typeof schema>) {
  if (data.opportunityId) await requireOpportunityAccess(data.opportunityId, "visits.view");
  const [company, contact, employee] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true } }) : null,
    data.contactId ? prisma.contact.findUnique({ where: { id: data.contactId }, select: { id: true } }) : null,
    data.employeeId ? prisma.user.findFirst({ where: { id: data.employeeId, status: "ACTIVE" }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.contactId && !contact) return null;
  if (data.employeeId && !employee) return null;
  return true;
}

function visitData(data: z.infer<typeof schema>, userId: string) {
  return {
    companyId: data.companyId || null,
    contactId: data.contactId || null,
    opportunityId: data.opportunityId || null,
    employeeId: data.employeeId || userId,
    visitDate: new Date(data.visitDate),
    purpose: data.purpose,
    discussion: data.discussion || null,
    customerRequirements: data.customerRequirements || null,
    result: data.result || null,
    nextAction: data.nextAction || null,
    nextFollowUpAt: data.nextFollowUpAt ? new Date(data.nextFollowUpAt) : null,
    notes: data.notes || null,
  };
}

export async function createVisitAction(formData: FormData) {
  const session = await requirePermission("visits.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !(await validateRefs(parsed.data))) return;
  const visit = await prisma.$transaction(async (tx) => {
    const created = await tx.visit.create({ data: { visitNumber: await nextBusinessNumber(tx, "VS"), ...visitData(parsed.data, session.user.id) } });
    if (created.nextFollowUpAt) {
      await tx.followUp.create({ data: { companyId: created.companyId, contactId: created.contactId, opportunityId: created.opportunityId, assignedToId: created.employeeId, createdById: session.user.id, type: "COMPANY_VISIT", scheduledAt: created.nextFollowUpAt, priority: "MEDIUM", subject: `Follow-up for visit ${created.visitNumber}` } });
    }
    await tx.activity.create({ data: { type: "VISIT", title: "Visit created", userId: session.user.id, companyId: created.companyId, contactId: created.contactId, opportunityId: created.opportunityId, visitId: created.id, metadata: { visitNumber: created.visitNumber } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "VISIT_CREATED", entityType: "Visit", entityId: created.id, newValues: { visitNumber: created.visitNumber } } });
    return created;
  });
  revalidatePath("/visits");
  revalidatePath("/follow-ups");
  redirect(`/visits/${visit.id}`);
}

export async function updateVisitAction(formData: FormData) {
  const session = await requirePermission("visits.edit");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id || !(await validateRefs(parsed.data))) return;
  const id = parsed.data.id;
  const existing = await prisma.visit.findUnique({ where: { id }, select: { employeeId: true } });
  if (session.user.roles?.includes("SALES_EMPLOYEE") && existing?.employeeId !== session.user.id) return;
  await prisma.$transaction(async (tx) => {
    await tx.visit.update({ where: { id }, data: visitData(parsed.data, session.user.id) });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "VISIT_UPDATED", entityType: "Visit", entityId: id } });
  });
  revalidatePath("/visits");
  revalidatePath(`/visits/${id}`);
}
