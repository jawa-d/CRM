"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/auth/audit";

export async function updateRolePermissionsAction(formData: FormData) {
  const session = await requirePermission("roles.manage");
  const roleId = String(formData.get("roleId") ?? "");
  const permissionIds = formData.getAll("permissionId").map(String).filter(Boolean);
  if (!roleId) return;

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId } }),
    prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      skipDuplicates: true,
    }),
  ]);

  await writeAuditLog({
    userId: session.user.id,
    action: "ROLE_PERMISSIONS_UPDATED",
    entityType: "Role",
    entityId: roleId,
    newValues: { permissionCount: permissionIds.length },
  });
  revalidatePath("/roles");
}
