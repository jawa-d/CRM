"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { decimalOrNull, nextBusinessNumber } from "@/lib/crm/business-sequence";
import { requireLeadAccess } from "@/lib/crm/permissions";

const leadSchema = z.object({
  id: z.string().optional(),
  customerType: z.enum(["INDIVIDUAL", "COMPANY"]),
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  secondaryPhone: z.string().trim().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  governorate: z.string().trim().optional(),
  address: z.string().trim().optional(),
  insuranceTypeId: z.string().optional().or(z.literal("")),
  estimatedSumInsured: z.string().optional(),
  estimatedPremium: z.string().optional(),
  currency: z.enum(["IQD", "USD"]),
  description: z.string().trim().optional(),
  sourceId: z.string().optional().or(z.literal("")),
  assignedToId: z.string().optional().or(z.literal("")),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  stage: z.enum(["NEW", "CONTACTED", "QUALIFIED", "QUOTATION", "NEGOTIATION", "WON", "LOST", "ARCHIVED"]),
  expectedCloseDate: z.string().optional(),
  nextFollowUpAt: z.string().optional(),
  lostReason: z.string().trim().optional(),
});

function dateOrNull(value?: string) {
  return value ? new Date(value) : null;
}

async function validateForeignIds(data: z.infer<typeof leadSchema>) {
  const [company, contact, insuranceType, source, assignedTo] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true, name: true } }) : null,
    data.contactId ? prisma.contact.findUnique({ where: { id: data.contactId }, select: { id: true, firstName: true, lastName: true, phone: true, email: true } }) : null,
    data.insuranceTypeId ? prisma.insuranceType.findFirst({ where: { id: data.insuranceTypeId, isActive: true }, select: { id: true } }) : null,
    data.sourceId ? prisma.leadSource.findFirst({ where: { id: data.sourceId, isActive: true }, select: { id: true } }) : null,
    data.assignedToId ? prisma.user.findFirst({ where: { id: data.assignedToId, status: "ACTIVE" }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.contactId && !contact) return null;
  if (data.insuranceTypeId && !insuranceType) return null;
  if (data.sourceId && !source) return null;
  if (data.assignedToId && !assignedTo) return null;
  return { company, contact, insuranceType, source, assignedTo };
}

function displayName(data: z.infer<typeof leadSchema>, refs: Awaited<ReturnType<typeof validateForeignIds>>) {
  if (data.customerType === "COMPANY") return refs?.company?.name ?? "Corporate customer";
  return `${data.firstName ?? ""} ${data.lastName ?? ""}`.trim() || data.phone || "Individual customer";
}

function leadData(data: z.infer<typeof leadSchema>, customerId?: string) {
  return {
    customerType: data.customerType,
    customerId,
    firstName: data.firstName || null,
    lastName: data.lastName || null,
    companyId: data.companyId || null,
    contactId: data.contactId || null,
    phone: data.phone || null,
    secondaryPhone: data.secondaryPhone || null,
    email: data.email || null,
    governorate: data.governorate || null,
    address: data.address || null,
    insuranceTypeId: data.insuranceTypeId || null,
    estimatedSumInsured: decimalOrNull(data.estimatedSumInsured ?? null),
    estimatedPremium: decimalOrNull(data.estimatedPremium ?? null),
    currency: data.currency,
    description: data.description || null,
    sourceId: data.sourceId || null,
    assignedToId: data.assignedToId || null,
    priority: data.priority,
    stage: data.stage,
    expectedCloseDate: dateOrNull(data.expectedCloseDate),
    nextFollowUpAt: dateOrNull(data.nextFollowUpAt),
    lostReason: data.stage === "LOST" ? data.lostReason || null : null,
    wonAt: data.stage === "WON" ? new Date() : null,
    lostAt: data.stage === "LOST" ? new Date() : null,
    archivedAt: data.stage === "ARCHIVED" ? new Date() : null,
  };
}

export async function createLeadAction(formData: FormData) {
  const session = await requirePermission("leads.create");
  const parsed = leadSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const data = parsed.data;
  const refs = await validateForeignIds(data);
  if (!refs) return;
  if (data.customerType === "INDIVIDUAL" && !data.phone && !data.email) return;
  if (data.customerType === "COMPANY" && !data.companyId) return;

  const lead = await prisma.$transaction(async (tx) => {
    const customer = data.customerType === "COMPANY"
      ? await tx.customer.upsert({
          where: { companyId: data.companyId || "" },
          update: { displayName: displayName(data, refs) },
          create: { customerType: "COMPANY", displayName: displayName(data, refs), companyId: data.companyId || null },
        })
      : await tx.customer.create({ data: { customerType: "INDIVIDUAL", displayName: displayName(data, refs) } });
    const created = await tx.lead.create({ data: { leadNumber: await nextBusinessNumber(tx, "LD"), ...leadData(data, customer.id) } });
    await tx.activity.create({ data: { type: "LEAD_CREATED", title: "Lead created", userId: session.user.id, leadId: created.id, companyId: created.companyId, contactId: created.contactId, metadata: { leadNumber: created.leadNumber } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "LEAD_CREATED", entityType: "Lead", entityId: created.id, newValues: { leadNumber: created.leadNumber, stage: created.stage } } });
    return created;
  });
  revalidatePath("/leads");
  redirect(`/leads/${lead.id}`);
}

export async function updateLeadAction(formData: FormData) {
  const parsed = leadSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const session = await requireLeadAccess(parsed.data.id, "leads.edit");
  const refs = await validateForeignIds(parsed.data);
  if (!refs) return;
  const old = await prisma.lead.findUnique({ where: { id: parsed.data.id }, select: { stage: true, assignedToId: true, leadNumber: true } });
  if (!old) return;
  await prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({ where: { id: parsed.data.id }, data: leadData(parsed.data) });
    await tx.activity.create({ data: { type: "LEAD_UPDATED", title: "Lead updated", userId: session.user.id, leadId: updated.id, companyId: updated.companyId, contactId: updated.contactId } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "LEAD_UPDATED", entityType: "Lead", entityId: updated.id, oldValues: old, newValues: { stage: updated.stage, assignedToId: updated.assignedToId } } });
  });
  revalidatePath("/leads");
  revalidatePath(`/leads/${parsed.data.id}`);
}

export async function changeLeadStageAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const stage = String(formData.get("stage") ?? "");
  if (!id || !["NEW", "CONTACTED", "QUALIFIED", "QUOTATION", "NEGOTIATION", "WON", "LOST", "ARCHIVED"].includes(stage)) return;
  const session = await requireLeadAccess(id, stage === "ARCHIVED" ? "leads.archive" : "leads.edit");
  const lostReason = String(formData.get("lostReason") ?? "").trim();
  if (stage === "LOST" && !lostReason) return;
  const old = await prisma.lead.findUnique({ where: { id }, select: { stage: true } });
  if (!old) return;
  const lead = await prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id },
      data: {
        stage: stage as typeof old.stage,
        wonAt: stage === "WON" ? new Date() : null,
        lostAt: stage === "LOST" ? new Date() : null,
        lostReason: stage === "LOST" ? lostReason : null,
        archivedAt: stage === "ARCHIVED" ? new Date() : null,
      },
    });
    await tx.activity.create({ data: { type: "STATUS_CHANGED", title: `Lead stage changed to ${stage}`, userId: session.user.id, leadId: id, companyId: updated.companyId, contactId: updated.contactId, metadata: { from: old.stage, to: stage } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "LEAD_STAGE_CHANGED", entityType: "Lead", entityId: id, oldValues: { stage: old.stage }, newValues: { stage, lostReason: stage === "LOST" ? lostReason : undefined } } });
    return updated;
  });
  revalidatePath("/leads");
  revalidatePath(`/leads/${lead.id}`);
}

export async function assignLeadAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const assignedToId = String(formData.get("assignedToId") ?? "");
  if (!id || !assignedToId) return;
  const session = await requireLeadAccess(id, "leads.edit");
  const assignee = await prisma.user.findFirst({ where: { id: assignedToId, status: "ACTIVE" }, select: { id: true } });
  if (!assignee) return;
  const old = await prisma.lead.findUnique({ where: { id }, select: { assignedToId: true } });
  const lead = await prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({ where: { id }, data: { assignedToId } });
    await tx.activity.create({ data: { type: "LEAD_UPDATED", title: "Lead reassigned", userId: session.user.id, leadId: id, companyId: updated.companyId, contactId: updated.contactId, metadata: { from: old?.assignedToId, to: assignedToId } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "LEAD_ASSIGNED", entityType: "Lead", entityId: id, oldValues: old ?? undefined, newValues: { assignedToId } } });
    return updated;
  });
  revalidatePath("/leads");
  revalidatePath(`/leads/${lead.id}`);
}
