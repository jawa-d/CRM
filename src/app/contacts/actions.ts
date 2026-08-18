"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/auth/audit";

const schema = z.object({
  id: z.string().optional(),
  companyId: z.string().optional().or(z.literal("")),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  jobTitle: z.string().trim().optional(),
  department: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  secondaryPhone: z.string().trim().optional(),
  whatsapp: z.string().trim().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  notes: z.string().trim().optional(),
  isPrimary: z.string().optional(),
});

export async function createContactAction(formData: FormData) {
  const session = await requirePermission("contacts.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const data = parsed.data;
  const companyId = data.companyId || null;
  if (companyId) {
    const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
    if (!company) return;
  }
  const contact = await prisma.$transaction(async (tx) => {
    const created = await tx.contact.create({ data: { ...data, companyId, email: data.email || null, isPrimary: data.isPrimary === "on" } });
    if (created.isPrimary && companyId) await tx.contact.updateMany({ where: { companyId, id: { not: created.id } }, data: { isPrimary: false } });
    return created;
  });
  await writeAuditLog({ userId: session.user.id, action: "CONTACT_CREATED", entityType: "Contact", entityId: contact.id, newValues: { email: contact.email, companyId } });
  revalidatePath("/contacts");
  redirect(`/contacts/${contact.id}`);
}

export async function updateContactAction(formData: FormData) {
  const session = await requirePermission("contacts.edit");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const old = await prisma.contact.findUnique({ where: { id: parsed.data.id } });
  if (!old) return;
  const data = parsed.data;
  const companyId = data.companyId || null;
  const contact = await prisma.$transaction(async (tx) => {
    const updated = await tx.contact.update({ where: { id: data.id }, data: { ...data, companyId, email: data.email || null, isPrimary: data.isPrimary === "on" } });
    if (updated.isPrimary && companyId) await tx.contact.updateMany({ where: { companyId, id: { not: updated.id } }, data: { isPrimary: false } });
    return updated;
  });
  await writeAuditLog({ userId: session.user.id, action: "CONTACT_UPDATED", entityType: "Contact", entityId: contact.id, oldValues: { email: old.email }, newValues: { email: contact.email, companyId } });
  revalidatePath("/contacts");
  revalidatePath(`/contacts/${contact.id}`);
}
