"use server";

import { Prisma, QuotationStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { decimalOrNull, nextBusinessNumber } from "@/lib/crm/business-sequence";
import { customerScopedWhere, requireLeadAccess, requireOpportunityAccess } from "@/lib/crm/permissions";

const schema = z.object({
  id: z.string().optional(),
  customerType: z.enum(["INDIVIDUAL","COMPANY"]),
  customerId: z.string().optional().or(z.literal("")),
  companyId: z.string().optional().or(z.literal("")),
  contactId: z.string().optional().or(z.literal("")),
  leadId: z.string().optional().or(z.literal("")),
  opportunityId: z.string().optional().or(z.literal("")),
  insuranceTypeId: z.string().optional().or(z.literal("")),
  sumInsured: z.string().optional(),
  currency: z.enum(["IQD","USD"]),
  basePremium: z.string().min(1),
  discountType: z.enum(["NONE","PERCENTAGE","FIXED"]),
  discountValue: z.string().optional(),
  validFrom: z.string().optional(),
  validUntil: z.string().optional(),
  terms: z.string().trim().max(6000).optional(),
  conditions: z.string().trim().max(6000).optional(),
  notes: z.string().trim().max(4000).optional(),
});

const transitions: Record<QuotationStatus, QuotationStatus[]> = {
  DRAFT: ["PENDING_APPROVAL", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["SENT", "CANCELLED"],
  SENT: ["UNDER_REVIEW", "ACCEPTED", "REJECTED", "CANCELLED"],
  UNDER_REVIEW: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: [],
  REJECTED: [],
  EXPIRED: ["CANCELLED"],
  CANCELLED: [],
};

function dateOrNull(value?: string) {
  return value ? new Date(value) : null;
}

function calculatePremium(data: z.infer<typeof schema>) {
  const basePremium = decimalOrNull(data.basePremium) ?? new Prisma.Decimal(0);
  if (basePremium.lessThan(0)) return null;
  const discountValue = decimalOrNull(data.discountValue ?? null) ?? new Prisma.Decimal(0);
  let discountAmount = new Prisma.Decimal(0);
  if (data.discountType === "PERCENTAGE") {
    if (discountValue.lessThan(0) || discountValue.greaterThan(100)) return null;
    discountAmount = basePremium.mul(discountValue).div(100);
  }
  if (data.discountType === "FIXED") {
    if (discountValue.lessThan(0) || discountValue.greaterThan(basePremium)) return null;
    discountAmount = discountValue;
  }
  const finalPremium = basePremium.minus(discountAmount);
  if (finalPremium.lessThan(0)) return null;
  return { basePremium, discountValue: data.discountType === "NONE" ? null : discountValue, discountAmount, finalPremium };
}

async function validateQuotationAccess(data: z.infer<typeof schema>) {
  if (data.leadId) await requireLeadAccess(data.leadId, "quotations.view");
  if (data.opportunityId) await requireOpportunityAccess(data.opportunityId, "quotations.view");
  const [company, contact, lead, opportunity, insuranceType] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true, customer: { select: { id: true } } } }) : null,
    data.contactId ? prisma.contact.findUnique({ where: { id: data.contactId }, select: { id: true } }) : null,
    data.leadId ? prisma.lead.findUnique({ where: { id: data.leadId }, select: { id: true, customerId: true } }) : null,
    data.opportunityId ? prisma.opportunity.findUnique({ where: { id: data.opportunityId }, select: { id: true, customerId: true, companyId: true, contactId: true, leadId: true, insuranceTypeId: true } }) : null,
    data.insuranceTypeId ? prisma.insuranceType.findFirst({ where: { id: data.insuranceTypeId, isActive: true }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.contactId && !contact) return null;
  if (data.leadId && !lead) return null;
  if (data.opportunityId && !opportunity) return null;
  if (data.insuranceTypeId && !insuranceType) return null;
  return { company, contact, lead, opportunity, insuranceType };
}

function quotationData(data: z.infer<typeof schema>, refs: Awaited<ReturnType<typeof validateQuotationAccess>>, money: NonNullable<ReturnType<typeof calculatePremium>>) {
  return {
    customerType: data.customerType,
    customerId: data.customerId || refs?.opportunity?.customerId || refs?.lead?.customerId || refs?.company?.customer?.id || null,
    companyId: data.companyId || refs?.opportunity?.companyId || null,
    contactId: data.contactId || refs?.opportunity?.contactId || null,
    leadId: data.leadId || refs?.opportunity?.leadId || null,
    opportunityId: data.opportunityId || null,
    insuranceTypeId: data.insuranceTypeId || refs?.opportunity?.insuranceTypeId || null,
    sumInsured: decimalOrNull(data.sumInsured ?? null),
    currency: data.currency,
    basePremium: money.basePremium,
    discountType: data.discountType,
    discountValue: money.discountValue,
    discountAmount: money.discountAmount,
    finalPremium: money.finalPremium,
    validFrom: dateOrNull(data.validFrom),
    validUntil: dateOrNull(data.validUntil),
    terms: data.terms || null,
    conditions: data.conditions || null,
    notes: data.notes || null,
  };
}

export async function createQuotationAction(formData: FormData) {
  const session = await requirePermission("quotations.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const refs = await validateQuotationAccess(parsed.data);
  const money = calculatePremium(parsed.data);
  if (!refs || !money) return;
  const quotation = await prisma.$transaction(async (tx) => {
    const created = await tx.quotation.create({ data: { quotationNumber: await nextBusinessNumber(tx, "QT"), createdById: session.user.id, status: "DRAFT", ...quotationData(parsed.data, refs, money) } });
    await tx.activity.create({ data: { type: "QUOTATION_CREATED", title: "Quotation created", userId: session.user.id, leadId: created.leadId, companyId: created.companyId, contactId: created.contactId, opportunityId: created.opportunityId, quotationId: created.id, metadata: { quotationNumber: created.quotationNumber, finalPremium: created.finalPremium.toString() } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "QUOTATION_CREATED", entityType: "Quotation", entityId: created.id, newValues: { quotationNumber: created.quotationNumber, finalPremium: created.finalPremium.toString(), status: created.status } } });
    return created;
  });
  revalidatePath("/quotations");
  revalidatePath("/dashboard");
  redirect(`/quotations/${quotation.id}`);
}

export async function updateQuotationAction(formData: FormData) {
  const session = await requirePermission("quotations.edit");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const existing = await prisma.quotation.findFirst({ where: { id: parsed.data.id, ...customerScopedWhere(session) }, select: { id: true, status: true } });
  if (!existing || existing.status !== "DRAFT") return;
  const refs = await validateQuotationAccess(parsed.data);
  const money = calculatePremium(parsed.data);
  if (!refs || !money) return;
  await prisma.$transaction(async (tx) => {
    const updated = await tx.quotation.update({ where: { id: parsed.data.id }, data: quotationData(parsed.data, refs, money) });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "QUOTATION_UPDATED", entityType: "Quotation", entityId: updated.id, newValues: { finalPremium: updated.finalPremium.toString() } } });
  });
  revalidatePath("/quotations");
  revalidatePath(`/quotations/${parsed.data.id}`);
}

export async function changeQuotationStatusAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as QuotationStatus;
  if (!id || !Object.values(QuotationStatus).includes(status)) return;
  const needsApproval = status === "APPROVED";
  const session = await requirePermission(needsApproval ? "quotations.approve" : "quotations.edit");
  const existing = await prisma.quotation.findFirst({ where: { id, ...customerScopedWhere(session) }, select: { status: true, createdById: true, quotationNumber: true } });
  if (!existing) return;
  if (!transitions[existing.status].includes(status)) return;
  await prisma.$transaction(async (tx) => {
    const updated = await tx.quotation.update({
      where: { id },
      data: {
        status,
        approvedById: status === "APPROVED" ? session.user.id : undefined,
        approvedAt: status === "APPROVED" ? new Date() : undefined,
        sentAt: status === "SENT" ? new Date() : undefined,
        acceptedAt: status === "ACCEPTED" ? new Date() : undefined,
        rejectedAt: status === "REJECTED" ? new Date() : undefined,
      },
    });
    await tx.activity.create({ data: { type: "STATUS_CHANGED", title: `Quotation status changed to ${status}`, userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, contactId: updated.contactId, opportunityId: updated.opportunityId, quotationId: id, metadata: { from: existing.status, to: status } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "QUOTATION_STATUS_CHANGED", entityType: "Quotation", entityId: id, oldValues: { status: existing.status }, newValues: { status } } });
    if (status === "PENDING_APPROVAL") {
      const approvers = await tx.user.findMany({ where: { roles: { some: { role: { permissions: { some: { permission: { key: "quotations.approve" } } } } } }, status: "ACTIVE" }, select: { id: true } });
      await tx.notification.createMany({ data: approvers.map((user) => ({ userId: user.id, type: "SYSTEM" as const, title: "Quotation approval requested", message: `${existing.quotationNumber} requires approval.`, link: `/quotations/${id}` })) });
    }
    if (existing.createdById && ["APPROVED","REJECTED"].includes(status)) {
      await tx.notification.create({ data: { userId: existing.createdById, type: "SYSTEM", title: `Quotation ${status.toLowerCase()}`, message: `${existing.quotationNumber} is now ${status}.`, link: `/quotations/${id}` } });
    }
  });
  revalidatePath("/quotations");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath(`/quotations/${id}`);
}
