"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { assignedOwnershipWhere, requireLeadAccess, requireOpportunityAccess } from "@/lib/crm/permissions";

const schema = z.object({
  id: z.string().optional(),
  leadId: z.string().optional().or(z.literal("")),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  opportunityId: z.string().optional().or(z.literal("")),
  assignedToId: z.string().optional().or(z.literal("")),
  type: z.enum(["PHONE_CALL","WHATSAPP","EMAIL","MEETING","COMPANY_VISIT","OTHER"]),
  scheduledAt: z.string().min(1),
  priority: z.enum(["LOW","MEDIUM","HIGH","URGENT"]),
  subject: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(4000).optional(),
  outcome: z.string().trim().max(2000).optional(),
  nextAction: z.string().trim().max(2000).optional(),
});

async function validateRefs(data: z.infer<typeof schema>) {
  if (data.leadId) await requireLeadAccess(data.leadId, "followups.view");
  if (data.opportunityId) await requireOpportunityAccess(data.opportunityId, "followups.view");
  const [company, contact, assignedTo] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true } }) : null,
    data.contactId ? prisma.contact.findUnique({ where: { id: data.contactId }, select: { id: true } }) : null,
    data.assignedToId ? prisma.user.findFirst({ where: { id: data.assignedToId, status: "ACTIVE" }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.contactId && !contact) return null;
  if (data.assignedToId && !assignedTo) return null;
  return true;
}

export async function createFollowUpAction(formData: FormData) {
  const session = await requirePermission("followups.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  if (!(await validateRefs(parsed.data))) return;
  await prisma.$transaction(async (tx) => {
    const created = await tx.followUp.create({ data: { leadId: parsed.data.leadId || null, companyId: parsed.data.companyId || null, contactId: parsed.data.contactId || null, opportunityId: parsed.data.opportunityId || null, assignedToId: parsed.data.assignedToId || session.user.id, createdById: session.user.id, type: parsed.data.type, scheduledAt: new Date(parsed.data.scheduledAt), status: "PENDING", priority: parsed.data.priority, subject: parsed.data.subject, notes: parsed.data.notes || null } });
    await tx.activity.create({ data: { type: "FOLLOW_UP_CREATED", title: "Follow-up created", userId: session.user.id, leadId: created.leadId, companyId: created.companyId, contactId: created.contactId, opportunityId: created.opportunityId, metadata: { subject: created.subject, scheduledAt: created.scheduledAt.toISOString() } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "FOLLOW_UP_CREATED", entityType: "FollowUp", entityId: created.id, newValues: { assignedToId: created.assignedToId, scheduledAt: created.scheduledAt.toISOString() } } });
    if (created.assignedToId && created.assignedToId !== session.user.id) await tx.notification.create({ data: { userId: created.assignedToId, type: "FOLLOW_UP_DUE", title: "Follow-up assigned", message: created.subject, link: "/follow-ups" } });
  });
  revalidatePath("/follow-ups");
  revalidatePath("/dashboard");
}

export async function completeFollowUpAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await requirePermission("followups.edit");
  const existing = await prisma.followUp.findFirst({ where: { id, ...assignedOwnershipWhere(session) }, select: { id: true } });
  if (!existing) return;
  const outcome = String(formData.get("outcome") ?? "").trim();
  const nextAction = String(formData.get("nextAction") ?? "").trim();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.followUp.update({ where: { id }, data: { status: "COMPLETED", completedAt: new Date(), outcome: outcome || null, nextAction: nextAction || null } });
    await tx.activity.create({ data: { type: "FOLLOW_UP_COMPLETED", title: "Follow-up completed", userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, contactId: updated.contactId, opportunityId: updated.opportunityId, metadata: { outcome, nextAction } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "FOLLOW_UP_COMPLETED", entityType: "FollowUp", entityId: id, newValues: { outcome, nextAction } } });
  });
  revalidatePath("/follow-ups");
  revalidatePath("/dashboard");
}

export async function rescheduleFollowUpAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const scheduledAt = String(formData.get("scheduledAt") ?? "");
  if (!id || !scheduledAt) return;
  const session = await requirePermission("followups.edit");
  const existing = await prisma.followUp.findFirst({ where: { id, ...assignedOwnershipWhere(session) }, select: { scheduledAt: true } });
  if (!existing) return;
  await prisma.$transaction(async (tx) => {
    await tx.followUp.update({ where: { id }, data: { scheduledAt: new Date(scheduledAt), status: "RESCHEDULED" } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "FOLLOW_UP_RESCHEDULED", entityType: "FollowUp", entityId: id, oldValues: { scheduledAt: existing.scheduledAt.toISOString() }, newValues: { scheduledAt } } });
  });
  revalidatePath("/follow-ups");
  revalidatePath("/dashboard");
}

export async function cancelFollowUpAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await requirePermission("followups.edit");
  const existing = await prisma.followUp.findFirst({ where: { id, ...assignedOwnershipWhere(session) }, select: { id: true } });
  if (!existing) return;
  await prisma.$transaction(async (tx) => {
    await tx.followUp.update({ where: { id }, data: { status: "CANCELLED" } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "FOLLOW_UP_CANCELLED", entityType: "FollowUp", entityId: id } });
  });
  revalidatePath("/follow-ups");
}
