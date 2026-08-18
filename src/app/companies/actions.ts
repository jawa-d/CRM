"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/auth/audit";

const schema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1),
  nameEn: z.string().trim().optional(),
  industry: z.string().trim().optional(),
  companySize: z.string().trim().optional(),
  website: z.string().trim().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  secondaryPhone: z.string().trim().optional(),
  governorate: z.string().trim().optional(),
  address: z.string().trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "STRATEGIC", "ARCHIVED"]),
  accountManagerId: z.string().optional().or(z.literal("")),
});

function code() {
  return `CO-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function createCompanyAction(formData: FormData) {
  const session = await requirePermission("companies.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const data = parsed.data;
  const manager = data.accountManagerId ? await prisma.user.findFirst({ where: { id: data.accountManagerId, status: "ACTIVE" }, select: { id: true } }) : null;
  const company = await prisma.company.create({
    data: {
      companyCode: code(),
      name: data.name,
      nameEn: data.nameEn || null,
      industry: data.industry || null,
      companySize: data.companySize || null,
      website: data.website || null,
      email: data.email || null,
      phone: data.phone || null,
      secondaryPhone: data.secondaryPhone || null,
      governorate: data.governorate || null,
      address: data.address || null,
      status: data.status,
      accountManagerId: manager?.id ?? null,
      customer: { create: { customerType: "COMPANY", displayName: data.name } },
    },
  });
  await writeAuditLog({ userId: session.user.id, action: "COMPANY_CREATED", entityType: "Company", entityId: company.id, newValues: { name: company.name, status: company.status } });
  revalidatePath("/companies");
  redirect(`/companies/${company.id}`);
}

export async function updateCompanyAction(formData: FormData) {
  const session = await requirePermission("companies.edit");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const old = await prisma.company.findUnique({ where: { id: parsed.data.id } });
  if (!old) return;
  const data = parsed.data;
  const manager = data.accountManagerId ? await prisma.user.findFirst({ where: { id: data.accountManagerId, status: "ACTIVE" }, select: { id: true } }) : null;
  const company = await prisma.company.update({
    where: { id: data.id },
    data: {
      name: data.name,
      nameEn: data.nameEn || null,
      industry: data.industry || null,
      companySize: data.companySize || null,
      website: data.website || null,
      email: data.email || null,
      phone: data.phone || null,
      secondaryPhone: data.secondaryPhone || null,
      governorate: data.governorate || null,
      address: data.address || null,
      status: data.status,
      accountManagerId: manager?.id ?? null,
      customer: { update: { displayName: data.name } },
    },
  });
  await writeAuditLog({ userId: session.user.id, action: "COMPANY_UPDATED", entityType: "Company", entityId: company.id, oldValues: { name: old.name, status: old.status }, newValues: { name: company.name, status: company.status } });
  revalidatePath("/companies");
  revalidatePath(`/companies/${company.id}`);
}

export async function archiveCompanyAction(formData: FormData) {
  const session = await requirePermission("companies.archive");
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const company = await prisma.company.update({ where: { id }, data: { status: "ARCHIVED", archivedAt: new Date() } });
  await writeAuditLog({ userId: session.user.id, action: "COMPANY_ARCHIVED", entityType: "Company", entityId: id, newValues: { status: company.status, archivedAt: company.archivedAt } });
  revalidatePath("/companies");
}
