"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function markNotificationReadAction(formData: FormData) {
  const session = await requireAuth();
  const id = String(formData.get("id") ?? "");
  const isRead = String(formData.get("isRead") ?? "true") === "true";
  if (!id) return;
  await prisma.notification.updateMany({ where: { id, userId: session.user.id }, data: { isRead, readAt: isRead ? new Date() : null } });
  revalidatePath("/notifications");
}

export async function markAllNotificationsReadAction() {
  const session = await requireAuth();
  await prisma.notification.updateMany({ where: { userId: session.user.id, isRead: false }, data: { isRead: true, readAt: new Date() } });
  revalidatePath("/notifications");
}
