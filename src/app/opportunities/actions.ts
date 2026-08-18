"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { decimalOrNull, nextBusinessNumber } from "@/lib/crm/business-sequence";
import { requireLeadAccess, requireOpportunityAccess } from "@/lib/crm/permissions";

const stages = ["NEW","QUALIFIED","QUOTATION","NEGOTIATION","WON","LOST","ON_HOLD"] as const;

const opportunitySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(200),
  customerId: z.string().optional().or(z.literal("")),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  leadId: z.string().optional().or(z.literal("")),
  insuranceTypeId: z.string().optional().or(z.literal("")),
  sumInsured: z.string().optional(),
  expectedPremium: z.string().optional(),
  currency: z.enum(["IQD","USD"]),
  probability: z.coerce.number().int().min(0).max(100),
  expectedCloseDate: z.string().optional(),
  assignedToId: z.string().optional().or(z.literal("")),
  sourceId: z.string().optional().or(z.literal("")),
  description: z.string().trim().max(4000).optional(),
});

function dateOrNull(value?: string) {
  return value ? new Date(value) : null;
}

async function validateRefs(data: z.infer<typeof opportunitySchema>) {
  const [company, contact, lead, insuranceType, assignedTo, source] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true, customer: { select: { id: true } } } }) : null,
    data.contactId ? prisma.contact.findUnique({ where: { id: data.contactId }, select: { id: true } }) : null,
    data.leadId ? prisma.lead.findUnique({ where: { id: data.leadId }, select: { id: true, customerId: true, assignedToId: true, companyId: true, contactId: true, insuranceTypeId: true, sourceId: true, estimatedSumInsured: true, estimatedPremium: true, currency: true } }) : null,
    data.insuranceTypeId ? prisma.insuranceType.findFirst({ where: { id: data.insuranceTypeId, isActive: true }, select: { id: true } }) : null,
    data.assignedToId ? prisma.user.findFirst({ where: { id: data.assignedToId, status: "ACTIVE" }, select: { id: true } }) : null,
    data.sourceId ? prisma.leadSource.findFirst({ where: { id: data.sourceId, isActive: true }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.contactId && !contact) return null;
  if (data.leadId && !lead) return null;
  if (data.insuranceTypeId && !insuranceType) return null;
  if (data.assignedToId && !assignedTo) return null;
  if (data.sourceId && !source) return null;
  return { company, contact, lead, insuranceType, assignedTo, source };
}

function opportunityData(data: z.infer<typeof opportunitySchema>, customerId?: string) {
  return {
    name: data.name,
    customerId: customerId || data.customerId || null,
    companyId: data.companyId || null,
    contactId: data.contactId || null,
    leadId: data.leadId || null,
    insuranceTypeId: data.insuranceTypeId || null,
    sumInsured: decimalOrNull(data.sumInsured ?? null),
    expectedPremium: decimalOrNull(data.expectedPremium ?? null),
    currency: data.currency,
    probability: data.probability,
    expectedCloseDate: dateOrNull(data.expectedCloseDate),
    assignedToId: data.assignedToId || null,
    sourceId: data.sourceId || null,
    description: data.description || null,
  };
}

export async function createOpportunityAction(formData: FormData) {
  const session = await requirePermission("opportunities.create");
  const parsed = opportunitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const refs = await validateRefs(parsed.data);
  if (!refs) return;
  if (parsed.data.leadId) await requireLeadAccess(parsed.data.leadId, "leads.view");
  const opportunity = await prisma.$transaction(async (tx) => {
    const created = await tx.opportunity.create({
      data: {
        opportunityNumber: await nextBusinessNumber(tx, "OP"),
        ...opportunityData(parsed.data, refs.lead?.customerId ?? refs.company?.customer?.id),
      },
    });
    await tx.activity.create({ data: { type: "OPPORTUNITY_CREATED", title: "Opportunity created", userId: session.user.id, leadId: created.leadId, companyId: created.companyId, contactId: created.contactId, opportunityId: created.id, metadata: { opportunityNumber: created.opportunityNumber } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_CREATED", entityType: "Opportunity", entityId: created.id, newValues: { opportunityNumber: created.opportunityNumber, stage: created.stage, assignedToId: created.assignedToId } } });
    if (created.assignedToId && created.assignedToId !== session.user.id) {
      await tx.notification.create({ data: { userId: created.assignedToId, type: "OPPORTUNITY_UPDATED", title: "Opportunity assigned", message: `${created.opportunityNumber} was assigned to you.`, link: `/opportunities/${created.id}` } });
    }
    return created;
  });
  revalidatePath("/opportunities");
  revalidatePath("/pipeline");
  revalidatePath("/dashboard");
  redirect(`/opportunities/${opportunity.id}`);
}

export async function createOpportunityFromLeadAction(formData: FormData) {
  const leadId = String(formData.get("leadId") ?? "");
  if (!leadId) return;
  const session = await requireLeadAccess(leadId, "opportunities.create");
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, include: { company: true, insuranceType: true } });
  if (!lead) return;
  const opportunity = await prisma.$transaction(async (tx) => {
    const created = await tx.opportunity.create({
      data: {
        opportunityNumber: await nextBusinessNumber(tx, "OP"),
        name: `${lead.insuranceType?.nameEn ?? "Insurance"} - ${lead.company?.name ?? (`${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim() || lead.leadNumber)}`,
        customerId: lead.customerId,
        companyId: lead.companyId,
        contactId: lead.contactId,
        leadId: lead.id,
        insuranceTypeId: lead.insuranceTypeId,
        sumInsured: lead.estimatedSumInsured,
        expectedPremium: lead.estimatedPremium,
        currency: lead.currency,
        probability: 25,
        expectedCloseDate: lead.expectedCloseDate,
        assignedToId: lead.assignedToId,
        sourceId: lead.sourceId,
        description: lead.description,
      },
    });
    await tx.activity.create({ data: { type: "OPPORTUNITY_CREATED", title: "Opportunity created from lead", userId: session.user.id, leadId: lead.id, companyId: lead.companyId, contactId: lead.contactId, opportunityId: created.id, metadata: { opportunityNumber: created.opportunityNumber, leadNumber: lead.leadNumber } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_CREATED_FROM_LEAD", entityType: "Opportunity", entityId: created.id, newValues: { opportunityNumber: created.opportunityNumber, leadId: lead.id } } });
    return created;
  });
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/opportunities");
  revalidatePath("/pipeline");
  redirect(`/opportunities/${opportunity.id}`);
}

export async function updateOpportunityAction(formData: FormData) {
  const parsed = opportunitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const session = await requireOpportunityAccess(parsed.data.id, "opportunities.edit");
  const refs = await validateRefs(parsed.data);
  if (!refs) return;
  const old = await prisma.opportunity.findUnique({ where: { id: parsed.data.id }, select: { stage: true, assignedToId: true } });
  await prisma.$transaction(async (tx) => {
    const updated = await tx.opportunity.update({ where: { id: parsed.data.id }, data: opportunityData(parsed.data, refs.lead?.customerId ?? refs.company?.customer?.id) });
    await tx.activity.create({ data: { type: "STATUS_CHANGED", title: "Opportunity updated", userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, contactId: updated.contactId, opportunityId: updated.id } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_UPDATED", entityType: "Opportunity", entityId: updated.id, oldValues: old ?? undefined, newValues: { assignedToId: updated.assignedToId, probability: updated.probability } } });
  });
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${parsed.data.id}`);
}

export async function changeOpportunityStageAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const stage = String(formData.get("stage") ?? "");
  const lostReason = String(formData.get("lostReason") ?? "").trim();
  if (!id || !stages.includes(stage as never)) return;
  const permission = stage === "LOST" || stage === "WON" ? "opportunities.edit" : "opportunities.edit";
  const session = await requireOpportunityAccess(id, permission);
  if (stage === "LOST" && !lostReason) return;
  const old = await prisma.opportunity.findUnique({ where: { id }, select: { stage: true } });
  if (!old) return;
  await prisma.$transaction(async (tx) => {
    const updated = await tx.opportunity.update({
      where: { id },
      data: {
        stage: stage as never,
        wonAt: stage === "WON" ? new Date() : null,
        lostAt: stage === "LOST" ? new Date() : null,
        lostReason: stage === "LOST" ? lostReason : null,
      },
    });
    await tx.activity.create({ data: { type: "STATUS_CHANGED", title: `Opportunity stage changed to ${stage}`, userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, contactId: updated.contactId, opportunityId: id, metadata: { from: old.stage, to: stage } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_STAGE_CHANGED", entityType: "Opportunity", entityId: id, oldValues: { stage: old.stage }, newValues: { stage, lostReason: stage === "LOST" ? lostReason : undefined } } });
  });
  revalidatePath("/opportunities");
  revalidatePath("/pipeline");
  revalidatePath("/dashboard");
  revalidatePath(`/opportunities/${id}`);
}

export async function assignOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const assignedToId = String(formData.get("assignedToId") ?? "");
  if (!id || !assignedToId) return;
  const session = await requireOpportunityAccess(id, "opportunities.edit");
  const assignee = await prisma.user.findFirst({ where: { id: assignedToId, status: "ACTIVE" }, select: { id: true } });
  if (!assignee) return;
  await prisma.$transaction(async (tx) => {
    const old = await tx.opportunity.findUnique({ where: { id }, select: { assignedToId: true } });
    const updated = await tx.opportunity.update({ where: { id }, data: { assignedToId } });
    await tx.activity.create({ data: { type: "STATUS_CHANGED", title: "Opportunity reassigned", userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, contactId: updated.contactId, opportunityId: id, metadata: { from: old?.assignedToId, to: assignedToId } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_ASSIGNED", entityType: "Opportunity", entityId: id, oldValues: old ?? undefined, newValues: { assignedToId } } });
    if (assignedToId !== session.user.id) await tx.notification.create({ data: { userId: assignedToId, type: "OPPORTUNITY_UPDATED", title: "Opportunity assigned", message: `${updated.opportunityNumber} was assigned to you.`, link: `/opportunities/${id}` } });
  });
  revalidatePath("/opportunities");
  revalidatePath("/pipeline");
  revalidatePath(`/opportunities/${id}`);
}

export async function archiveOpportunityAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const session = await requireOpportunityAccess(id, "opportunities.archive");
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.update({ where: { id }, data: { archivedAt: new Date() } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "OPPORTUNITY_ARCHIVED", entityType: "Opportunity", entityId: id } });
  });
  revalidatePath("/opportunities");
  revalidatePath("/pipeline");
  redirect("/opportunities");
}
