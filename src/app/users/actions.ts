"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { hashPassword, validatePasswordPolicy } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/auth/audit";

const createUserSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  department: z.string().trim().optional(),
  jobTitle: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  roleId: z.string().min(1),
  password: z.string().min(1),
});

export async function createUserAction(formData: FormData) {
  const session = await requirePermission("users.create");
  const parsed = createUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;

  const passwordCheck = validatePasswordPolicy(parsed.data.password);
  if (!passwordCheck.valid) return;

  const passwordHash = await hashPassword(parsed.data.password);
  const displayName = `${parsed.data.firstName} ${parsed.data.lastName}`.trim();
  const user = await prisma.user.create({
    data: {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      displayName,
      email: parsed.data.email,
      department: parsed.data.department || null,
      jobTitle: parsed.data.jobTitle || null,
      phone: parsed.data.phone || null,
      status: "ACTIVE",
      passwordHash,
      mustChangePassword: true,
      roles: { create: { roleId: parsed.data.roleId } },
    },
  });

  await writeAuditLog({
    userId: session.user.id,
    action: "USER_CREATED",
    entityType: "User",
    entityId: user.id,
    newValues: { email: user.email, roleId: parsed.data.roleId },
  });
  revalidatePath("/users");
}

export async function updateUserStatusAction(formData: FormData) {
  const session = await requirePermission("users.edit");
  const userId = String(formData.get("userId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!userId || !["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"].includes(status)) return;

  const user = await prisma.user.findUnique({ where: { id: userId }, include: { roles: { include: { role: true } } } });
  if (!user) return;
  if (user.roles.some((entry) => entry.role.name === "SUPER_ADMIN") && status !== "ACTIVE") {
    const activeSuperAdmins = await prisma.user.count({
      where: { status: "ACTIVE", roles: { some: { role: { name: "SUPER_ADMIN" } } } },
    });
    if (activeSuperAdmins <= 1) return;
  }

  await prisma.user.update({ where: { id: userId }, data: { status: status as "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING" } });
  await writeAuditLog({
    userId: session.user.id,
    action: "USER_STATUS_UPDATED",
    entityType: "User",
    entityId: userId,
    oldValues: { status: user.status },
    newValues: { status },
  });
  revalidatePath("/users");
}

export async function assignRoleAction(formData: FormData) {
  const session = await requirePermission("users.manage");
  const userId = String(formData.get("userId") ?? "");
  const roleId = String(formData.get("roleId") ?? "");
  if (!userId || !roleId) return;

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId, roleId } },
    update: {},
    create: { userId, roleId },
  });
  await writeAuditLog({
    userId: session.user.id,
    action: "USER_ROLE_ASSIGNED",
    entityType: "User",
    entityId: userId,
    newValues: { roleId },
  });
  revalidatePath("/users");
}
