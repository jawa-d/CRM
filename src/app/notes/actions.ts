"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { requireLeadAccess, requireOpportunityAccess } from "@/lib/crm/permissions";

const schema = z.object({
  content: z.string().trim().min(1).max(4000),
  leadId: z.string().optional().or(z.literal("")),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  opportunityId: z.string().optional().or(z.literal("")),
  quotationId: z.string().optional().or(z.literal("")),
  visitId: z.string().optional().or(z.literal("")),
  returnPath: z.string().optional(),
});

export async function createNoteAction(formData: FormData) {
  const session = await requireAuth();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const data = parsed.data;
  const relationCount = [data.leadId, data.companyId, data.contactId, data.opportunityId, data.quotationId, data.visitId].filter(Boolean).length;
  if (relationCount !== 1) return;
  if (data.leadId) await requireLeadAccess(data.leadId, "leads.view");
  if (data.opportunityId) await requireOpportunityAccess(data.opportunityId, "opportunities.view");
  if (data.quotationId) {
    const quotation = await prisma.quotation.findUnique({ where: { id: data.quotationId }, select: { leadId: true, opportunityId: true } });
    if (!quotation) return;
    if (quotation.leadId) await requireLeadAccess(quotation.leadId, "quotations.view");
    if (quotation.opportunityId) await requireOpportunityAccess(quotation.opportunityId, "quotations.view");
  }
  if (data.visitId) {
    const visit = await prisma.visit.findUnique({ where: { id: data.visitId }, select: { employeeId: true, opportunityId: true } });
    if (!visit) return;
    if (session.user.roles?.includes("SALES_EMPLOYEE") && visit.employeeId !== session.user.id) return;
    if (visit.opportunityId) await requireOpportunityAccess(visit.opportunityId, "visits.view");
  }
  await prisma.$transaction(async (tx) => {
    const note = await tx.note.create({ data: { content: data.content, createdById: session.user.id, leadId: data.leadId || null, companyId: data.companyId || null, contactId: data.contactId || null, opportunityId: data.opportunityId || null, quotationId: data.quotationId || null, visitId: data.visitId || null } });
    await tx.activity.create({ data: { type: "NOTE_ADDED", title: "Note added", userId: session.user.id, leadId: data.leadId || null, companyId: data.companyId || null, contactId: data.contactId || null, opportunityId: data.opportunityId || null, quotationId: data.quotationId || null, visitId: data.visitId || null, metadata: { noteId: note.id } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "NOTE_ADDED", entityType: "Note", entityId: note.id, newValues: { parent: data.returnPath ?? "related entity" } } });
  });
  revalidatePath(data.returnPath || "/dashboard");
}
