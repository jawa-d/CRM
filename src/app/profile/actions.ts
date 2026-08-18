"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { hashPassword, validatePasswordPolicy, verifyPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/auth/audit";

const profileSchema = z.object({
  displayName: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  language: z.enum(["AR", "EN"]),
  theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
});

export async function updateProfileAction(formData: FormData) {
  const session = await requireAuth();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      displayName: parsed.data.displayName,
      phone: parsed.data.phone || null,
      language: parsed.data.language,
      theme: parsed.data.theme,
    },
  });
  await writeAuditLog({
    userId: session.user.id,
    action: "PROFILE_UPDATED",
    entityType: "User",
    entityId: session.user.id,
    newValues: { displayName: parsed.data.displayName, language: parsed.data.language, theme: parsed.data.theme },
  });
  revalidatePath("/profile");
}

export async function changePasswordAction(formData: FormData) {
  const session = await requireAuth();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (newPassword !== confirmPassword) return;
  if (!validatePasswordPolicy(newPassword).valid) return;

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { passwordHash: true } });
  if (!user?.passwordHash) return;
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) return;

  await prisma.user.update({
    where: { id: session.user.id },
    data: { passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date(), mustChangePassword: false },
  });
  await writeAuditLog({
    userId: session.user.id,
    action: "PASSWORD_CHANGED",
    entityType: "User",
    entityId: session.user.id,
  });
  redirect("/dashboard");
}
