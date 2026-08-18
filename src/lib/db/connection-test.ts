import { prisma } from "@/lib/prisma";

export async function testDatabaseConnection() {
  const [users, roles, insuranceTypes] = await Promise.all([
    prisma.user.count(),
    prisma.role.count(),
    prisma.insuranceType.count(),
  ]);

  return {
    ok: true,
    counts: {
      users,
      roles,
      insuranceTypes,
    },
  };
}
