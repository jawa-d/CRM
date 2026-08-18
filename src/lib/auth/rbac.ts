import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function getUserAccess(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      roles: {
        select: {
          role: {
            select: {
              name: true,
              permissions: {
                select: {
                  permission: {
                    select: { key: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const roles = user?.roles.map((entry) => entry.role.name) ?? [];
  const permissions = new Set<string>();
  for (const entry of user?.roles ?? []) {
    for (const rolePermission of entry.role.permissions) {
      permissions.add(rolePermission.permission.key);
    }
  }

  return { user, roles, permissions: [...permissions] };
}

export function hasRole(roles: string[], role: string) {
  return roles.includes(role);
}

export function hasPermission(permissions: string[], permission: string) {
  return permissions.includes(permission);
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session;
}

export async function requirePermission(permission: string) {
  const session = await requireAuth();
  const permissions = session.user.permissions ?? [];
  if (!hasPermission(permissions, permission)) {
    redirect("/403");
  }
  return session;
}

export async function requireRole(role: string) {
  const session = await requireAuth();
  const roles = session.user.roles ?? [];
  if (!hasRole(roles, role)) {
    redirect("/403");
  }
  return session;
}
