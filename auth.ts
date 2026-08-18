import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { LOGIN_FAILURE_LIMIT, LOGIN_LOCK_MINUTES } from "@/lib/auth/constants";
import { verifyPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/auth/audit";

const credentialsSchema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1),
});

async function collectAccess(userId: string) {
  const roles = await prisma.userRole.findMany({
    where: { userId },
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
  });

  const roleNames = roles.map((entry) => entry.role.name);
  const permissions = new Set<string>();
  for (const entry of roles) {
    for (const rolePermission of entry.role.permissions) {
      permissions.add(rolePermission.permission.key);
    }
  }

  return { roles: roleNames, permissions: [...permissions] };
}

async function recordFailedLogin(userId: string, currentAttempts: number) {
  const failedLoginAttempts = currentAttempts + 1;
  const lockedUntil =
    failedLoginAttempts >= LOGIN_FAILURE_LIMIT
      ? new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000)
      : null;

  await prisma.user.update({
    where: { id: userId },
    data: { failedLoginAttempts, lockedUntil },
  });

  await writeAuditLog({
    userId,
    action: "LOGIN_FAILED",
    entityType: "User",
    entityId: userId,
    newValues: { failedLoginAttempts, locked: Boolean(lockedUntil) },
  });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
            passwordHash: true,
            status: true,
            language: true,
            theme: true,
            failedLoginAttempts: true,
            lockedUntil: true,
            mustChangePassword: true,
          },
        });

        if (!user?.passwordHash) return null;
        if (user.status !== "ACTIVE") return null;
        if (user.lockedUntil && user.lockedUntil > new Date()) return null;

        const passwordOk = await verifyPassword(password, user.passwordHash);
        if (!passwordOk) {
          await recordFailedLogin(user.id, user.failedLoginAttempts);
          return null;
        }

        const access = await collectAccess(user.id);
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
          },
        });

        await writeAuditLog({
          userId: user.id,
          action: "LOGIN_SUCCESS",
          entityType: "User",
          entityId: user.id,
        });

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          image: user.avatarUrl,
          displayName: user.displayName,
          language: user.language,
          theme: user.theme,
          mustChangePassword: user.mustChangePassword,
          roles: access.roles,
          permissions: access.permissions,
        };
      },
    }),
  ],
});
