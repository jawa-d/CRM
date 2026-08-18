import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import fs from "node:fs";

function readEnvFile() {
  return fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
}

function readEnvValue(contents, key) {
  const line = contents.split(/\r?\n/).find((entry) => new RegExp(`^\\s*${key}\\s*=`).test(entry));
  return line?.replace(new RegExp(`^\\s*${key}\\s*=\\s*`), "").trim().replace(/^"|"$/g, "");
}

function ensureLocalEnvValue(contents, key, value) {
  if (readEnvValue(contents, key)) return contents;
  const suffix = contents.endsWith("\n") || contents.length === 0 ? "" : "\n";
  return `${contents}${suffix}${key}="${value}"\n`;
}

let envLocal = readEnvFile();
for (const key of ["DATABASE_URL", "AUTH_SECRET"]) {
  const value = process.env[key] ?? readEnvValue(envLocal, key);
  if (value) process.env[key] = value;
}

const generatedPassword = crypto.randomBytes(24).toString("base64url");
envLocal = ensureLocalEnvValue(envLocal, "ADMIN_EMAIL", "admin@takaful.local");
envLocal = ensureLocalEnvValue(envLocal, "ADMIN_INITIAL_PASSWORD", generatedPassword);
fs.writeFileSync(".env.local", envLocal);

const adminEmail = process.env.ADMIN_EMAIL ?? readEnvValue(envLocal, "ADMIN_EMAIL");
const adminPassword = process.env.ADMIN_INITIAL_PASSWORD ?? readEnvValue(envLocal, "ADMIN_INITIAL_PASSWORD");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
if (!adminEmail || !adminPassword) throw new Error("Admin bootstrap environment is not configured.");

const prisma = new PrismaClient();

async function main() {
  const role = await prisma.role.findUnique({ where: { name: "SUPER_ADMIN" } });
  if (!role) throw new Error("SUPER_ADMIN role does not exist. Run prisma seed first.");

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing?.passwordHash) {
    console.log("Admin bootstrap skipped: admin already has a password hash.");
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { status: "ACTIVE", passwordHash, mustChangePassword: true },
      })
    : await prisma.user.create({
        data: {
          employeeCode: "LOCAL-ADMIN-001",
          firstName: "Local",
          lastName: "Admin",
          displayName: "Local Admin",
          email: adminEmail,
          department: "IT",
          jobTitle: "System Administrator",
          status: "ACTIVE",
          passwordHash,
          mustChangePassword: true,
        },
      });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    update: {},
    create: { userId: user.id, roleId: role.id },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "ADMIN_BOOTSTRAPPED",
      entityType: "User",
      entityId: user.id,
      newValues: { email: user.email, mustChangePassword: true },
    },
  });

  console.log("Admin bootstrap completed. Credentials are stored only in .env.local.");
}

main()
  .finally(async () => prisma.$disconnect())
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
