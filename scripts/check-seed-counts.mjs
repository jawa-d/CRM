import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const envLocal = fs.readFileSync(".env.local", "utf8");
const line = envLocal.split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^"|"$/g, "");

const prisma = new PrismaClient();

try {
  const counts = {
    users: await prisma.user.count(),
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    insuranceTypes: await prisma.insuranceType.count(),
    leadSources: await prisma.leadSource.count(),
    companies: await prisma.company.count(),
    contacts: await prisma.contact.count(),
    leads: await prisma.lead.count(),
    opportunities: await prisma.opportunity.count(),
    quotations: await prisma.quotation.count(),
    followUps: await prisma.followUp.count(),
    visits: await prisma.visit.count(),
    tasks: await prisma.task.count(),
    activities: await prisma.activity.count(),
    notifications: await prisma.notification.count(),
  };
  for (const [key, value] of Object.entries(counts)) {
    console.log(`${key}=${value}`);
  }
} finally {
  await prisma.$disconnect();
}
