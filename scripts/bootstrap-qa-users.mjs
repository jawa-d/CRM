import fs from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

function loadEnv() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].trim().replace(/^"|"$/g, "");
  }
}

function requireSafeConfig() {
  if (process.env.QA_BOOTSTRAP_ENABLED !== "true") {
    throw new Error("Refusing to create QA users unless QA_BOOTSTRAP_ENABLED=true.");
  }
  const password = process.env.QA_SHARED_PASSWORD;
  if (!password || password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error("QA_SHARED_PASSWORD must be set through the environment and follow the password policy.");
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
  return password;
}

loadEnv();
const password = requireSafeConfig();
const prisma = new PrismaClient();

const users = [
  { role: "SUPER_ADMIN", email: "qa.superadmin@takaful.example", firstName: "QA", lastName: "SuperAdmin", displayName: "QA Super Admin", employeeCode: "QA-SUPER-001", department: "QA", jobTitle: "QA Super Admin" },
  { role: "SALES_MANAGER", email: "qa.manager@takaful.example", firstName: "QA", lastName: "Manager", displayName: "QA Sales Manager", employeeCode: "QA-MANAGER-001", department: "Sales QA", jobTitle: "QA Sales Manager" },
  { role: "SALES_EMPLOYEE", email: "qa.sales.a@takaful.example", firstName: "QA", lastName: "Sales A", displayName: "QA Sales Employee A", employeeCode: "QA-SALES-A", department: "Sales QA", jobTitle: "QA Sales Employee" },
  { role: "SALES_EMPLOYEE", email: "qa.sales.b@takaful.example", firstName: "QA", lastName: "Sales B", displayName: "QA Sales Employee B", employeeCode: "QA-SALES-B", department: "Sales QA", jobTitle: "QA Sales Employee" },
  { role: "READ_ONLY", email: "qa.readonly@takaful.example", firstName: "QA", lastName: "Read Only", displayName: "QA Read Only", employeeCode: "QA-READ-001", department: "QA", jobTitle: "QA Read Only" },
];

try {
  const passwordHash = await bcrypt.hash(password, 12);
  for (const user of users) {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: user.role } });
    const created = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName,
        department: user.department,
        jobTitle: user.jobTitle,
        status: "ACTIVE",
        passwordHash,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      create: {
        email: user.email,
        employeeCode: user.employeeCode,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName,
        department: user.department,
        jobTitle: user.jobTitle,
        status: "ACTIVE",
        passwordHash,
        mustChangePassword: false,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: created.id, roleId: role.id } },
      update: {},
      create: { userId: created.id, roleId: role.id },
    });
  }
  console.log("qa_users_ready=5");
} finally {
  await prisma.$disconnect();
}
