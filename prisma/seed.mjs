import { PrismaClient } from "@prisma/client";
import fs from "node:fs";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return;
  const envLocal = fs.readFileSync(".env.local", "utf8");
  const line = envLocal.split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
  if (!line) {
    throw new Error("DATABASE_URL is not configured in .env.local");
  }
  process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^"|"$/g, "");
}

loadDatabaseUrl();

const prisma = new PrismaClient();

const modules = {
  dashboard: ["view"],
  leads: ["view", "create", "edit", "delete", "archive", "export", "manage"],
  companies: ["view", "create", "edit", "delete", "archive", "export", "manage"],
  contacts: ["view", "create", "edit", "delete", "archive", "export"],
  opportunities: ["view", "create", "edit", "delete", "archive", "export", "approve", "manage"],
  quotations: ["view", "create", "edit", "delete", "archive", "export", "approve", "manage"],
  followups: ["view", "create", "edit", "delete", "manage"],
  visits: ["view", "create", "edit", "delete", "export"],
  tasks: ["view", "create", "edit", "delete", "manage"],
  reports: ["view", "export"],
  users: ["view", "create", "edit", "delete", "manage"],
  roles: ["view", "create", "edit", "delete", "manage"],
  settings: ["view", "edit", "manage"],
  audit: ["view", "export"],
};

const roleDefinitions = [
  { name: "SUPER_ADMIN", displayNameAr: "مدير النظام", displayNameEn: "Super Admin", description: "Full system access.", all: true },
  { name: "MANAGEMENT", displayNameAr: "الإدارة", displayNameEn: "Management", description: "Executive read, reports, and approvals." },
  { name: "SALES_MANAGER", displayNameAr: "مدير المبيعات", displayNameEn: "Sales Manager", description: "Sales team workflow and reporting." },
  { name: "SALES_EMPLOYEE", displayNameAr: "موظف المبيعات", displayNameEn: "Sales Employee", description: "Assigned sales workflow." },
  { name: "PRODUCTION", displayNameAr: "الإنتاج", displayNameEn: "Production", description: "Quotation and production access." },
  { name: "READ_ONLY", displayNameAr: "قراءة فقط", displayNameEn: "Read Only", description: "Read-only system access." },
];

const insuranceTypes = [
  ["MOTOR", "تأمين المركبات", "Motor Insurance"],
  ["HEALTH", "التأمين الصحي", "Health Insurance"],
  ["TRAVEL", "تأمين السفر", "Travel Insurance"],
  ["ENGINEERING", "التأمين الهندسي", "Engineering Insurance"],
  ["MARINE", "التأمين البحري", "Marine Insurance"],
  ["FIRE_PROPERTY", "تأمين الحريق والممتلكات", "Fire & Property Insurance"],
  ["GENERAL", "التأمين العام", "General Insurance"],
];

const leadSources = [
  ["website", "الموقع الإلكتروني", "Website"],
  ["whatsapp", "واتساب", "WhatsApp"],
  ["facebook", "فيسبوك", "Facebook"],
  ["instagram", "إنستغرام", "Instagram"],
  ["phone", "الهاتف", "Phone"],
  ["company_visit", "زيارة شركة", "Company Visit"],
  ["referral", "إحالة", "Referral"],
  ["other", "أخرى", "Other"],
];

function permissionsForRole(role, allKeys) {
  if (role === "SUPER_ADMIN") return allKeys;
  if (role === "READ_ONLY") return allKeys.filter((key) => key.endsWith(".view"));
  if (role === "MANAGEMENT") return allKeys.filter((key) => key.endsWith(".view") || key.endsWith(".export") || key.endsWith(".approve"));
  if (role === "SALES_MANAGER") return allKeys.filter((key) => /^(dashboard|leads|companies|contacts|opportunities|quotations|followups|visits|tasks|reports)\./.test(key) && !key.endsWith(".delete"));
  if (role === "SALES_EMPLOYEE") return allKeys.filter((key) => /^(dashboard|leads|companies|contacts|opportunities|quotations|followups|visits|tasks)\./.test(key) && !key.endsWith(".delete") && !key.endsWith(".approve") && !key.endsWith(".manage"));
  if (role === "PRODUCTION") return allKeys.filter((key) => /^(dashboard|companies|contacts|opportunities|quotations|tasks)\./.test(key) && !key.endsWith(".delete"));
  return [];
}

async function main() {
  const permissionKeys = [];
  for (const [module, actions] of Object.entries(modules)) {
    for (const action of actions) {
      const key = `${module}.${action}`;
      permissionKeys.push(key);
    }
  }

  await prisma.permission.createMany({
    data: permissionKeys.map((key) => {
      const [module, action] = key.split(".");
      return { key, module, action, description: `${action} permission for ${module}` };
    }),
    skipDuplicates: true,
  });

  await prisma.role.createMany({
    data: roleDefinitions.map((role) => ({
      name: role.name,
      displayNameAr: role.displayNameAr,
      displayNameEn: role.displayNameEn,
      description: role.description,
      isSystem: true,
    })),
    skipDuplicates: true,
  });

  const [roleRecords, permissionRecords] = await Promise.all([
    prisma.role.findMany(),
    prisma.permission.findMany(),
  ]);
  const roleByName = new Map(roleRecords.map((role) => [role.name, role]));
  const permissionByKey = new Map(permissionRecords.map((permission) => [permission.key, permission]));
  const rolePermissions = roleDefinitions.flatMap((role) => {
    const roleRecord = roleByName.get(role.name);
    if (!roleRecord) return [];
    return permissionsForRole(role.name, permissionKeys)
      .map((key) => permissionByKey.get(key))
      .filter(Boolean)
      .map((permission) => ({ roleId: roleRecord.id, permissionId: permission.id }));
  });

  await prisma.rolePermission.createMany({
    data: rolePermissions,
    skipDuplicates: true,
  });

  await prisma.insuranceType.createMany({
    data: insuranceTypes.map(([code, nameAr, nameEn], index) => ({
      code,
      nameAr,
      nameEn,
      isActive: true,
      sortOrder: index + 1,
    })),
    skipDuplicates: true,
  });

  await prisma.leadSource.createMany({
    data: leadSources.map(([key, nameAr, nameEn], index) => ({
      key,
      nameAr,
      nameEn,
      isActive: true,
      sortOrder: index + 1,
    })),
    skipDuplicates: true,
  });

  const superAdmin = await prisma.user.upsert({
    where: { email: "jawad.demo@takaful.example" },
    update: { status: "ACTIVE" },
    create: {
      employeeCode: "DEV-IT-001",
      firstName: "Jawad",
      lastName: "Hadi",
      displayName: "Jawad Kadhim Hadi",
      email: "jawad.demo@takaful.example",
      phone: "07700000001",
      department: "IT",
      jobTitle: "Systems Administrator",
      status: "ACTIVE",
      language: "AR",
      theme: "SYSTEM",
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: "ali.sales@takaful.example" },
    update: { status: "ACTIVE" },
    create: {
      employeeCode: "DEV-SALES-001",
      firstName: "Ali",
      lastName: "Hassan",
      displayName: "Ali Hassan",
      email: "ali.sales@takaful.example",
      phone: "07700000002",
      department: "Sales",
      jobTitle: "Sales Manager",
      status: "ACTIVE",
    },
  });

  const superRole = await prisma.role.findUniqueOrThrow({ where: { name: "SUPER_ADMIN" } });
  const salesRole = await prisma.role.findUniqueOrThrow({ where: { name: "SALES_MANAGER" } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: superAdmin.id, roleId: superRole.id } }, update: {}, create: { userId: superAdmin.id, roleId: superRole.id } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: salesUser.id, roleId: salesRole.id } }, update: {}, create: { userId: salesUser.id, roleId: salesRole.id } });

  const company = await prisma.company.upsert({
    where: { companyCode: "DEV-CO-0001" },
    update: {},
    create: {
      companyCode: "DEV-CO-0001",
      name: "Al-Rafidain Contracting",
      nameEn: "Al-Rafidain Contracting",
      industry: "Construction",
      companySize: "350 employees",
      email: "info@rafidain.example",
      phone: "07700001000",
      governorate: "Baghdad",
      address: "Al-Mansour, Baghdad",
      accountManagerId: salesUser.id,
    },
  });

  const customer = await prisma.customer.upsert({
    where: { companyId: company.id },
    update: { displayName: company.name },
    create: { customerType: "COMPANY", displayName: company.name, companyId: company.id },
  });

  const contact = await prisma.contact.create({
    data: {
      companyId: company.id,
      firstName: "Ahmed",
      lastName: "Jasim",
      jobTitle: "General Manager",
      department: "Management",
      phone: "07700001001",
      whatsapp: "07700001001",
      email: "ahmed.jasim@rafidain.example",
      isPrimary: true,
    },
  });

  const engineering = await prisma.insuranceType.findUniqueOrThrow({ where: { code: "ENGINEERING" } });
  const website = await prisma.leadSource.findUniqueOrThrow({ where: { key: "website" } });

  const lead = await prisma.lead.upsert({
    where: { leadNumber: "LD-2026-000001" },
    update: {},
    create: {
      leadNumber: "LD-2026-000001",
      customerType: "COMPANY",
      customerId: customer.id,
      firstName: "Ahmed",
      lastName: "Jasim",
      companyId: company.id,
      contactId: contact.id,
      phone: "07700001001",
      email: "ahmed.jasim@rafidain.example",
      governorate: "Baghdad",
      insuranceTypeId: engineering.id,
      estimatedSumInsured: "2500000",
      estimatedPremium: "125000",
      currency: "IQD",
      sourceId: website.id,
      assignedToId: salesUser.id,
      priority: "HIGH",
      stage: "QUOTATION",
      expectedCloseDate: new Date("2026-09-01T09:00:00.000Z"),
      nextFollowUpAt: new Date("2026-08-20T07:30:00.000Z"),
    },
  });

  const opportunity = await prisma.opportunity.upsert({
    where: { opportunityNumber: "OP-2026-000001" },
    update: {},
    create: {
      opportunityNumber: "OP-2026-000001",
      name: "Engineering Insurance - Al-Rafidain Contracting",
      customerId: customer.id,
      companyId: company.id,
      contactId: contact.id,
      leadId: lead.id,
      insuranceTypeId: engineering.id,
      stage: "QUOTATION",
      sumInsured: "2500000",
      expectedPremium: "125000",
      currency: "IQD",
      probability: 65,
      expectedCloseDate: new Date("2026-09-01T09:00:00.000Z"),
      assignedToId: salesUser.id,
      sourceId: website.id,
    },
  });

  await prisma.quotation.upsert({
    where: { quotationNumber: "QT-2026-000001" },
    update: {},
    create: {
      quotationNumber: "QT-2026-000001",
      customerType: "COMPANY",
      customerId: customer.id,
      companyId: company.id,
      contactId: contact.id,
      leadId: lead.id,
      opportunityId: opportunity.id,
      insuranceTypeId: engineering.id,
      sumInsured: "2500000",
      currency: "IQD",
      basePremium: "125000",
      discountType: "PERCENTAGE",
      discountValue: "5",
      discountAmount: "6250",
      finalPremium: "118750",
      status: "SENT",
      validFrom: new Date("2026-08-18T00:00:00.000Z"),
      validUntil: new Date("2026-09-17T00:00:00.000Z"),
      createdById: salesUser.id,
      sentAt: new Date("2026-08-18T09:00:00.000Z"),
    },
  });

  await prisma.followUp.create({
    data: {
      leadId: lead.id,
      companyId: company.id,
      contactId: contact.id,
      opportunityId: opportunity.id,
      assignedToId: salesUser.id,
      createdById: salesUser.id,
      type: "PHONE_CALL",
      scheduledAt: new Date("2026-08-20T07:30:00.000Z"),
      status: "PENDING",
      priority: "HIGH",
      subject: "Confirm quotation review",
      notes: "Development seed follow-up for frontend integration testing.",
    },
  });

  await prisma.visit.upsert({
    where: { visitNumber: "VS-2026-000001" },
    update: {},
    create: {
      visitNumber: "VS-2026-000001",
      companyId: company.id,
      contactId: contact.id,
      opportunityId: opportunity.id,
      employeeId: salesUser.id,
      visitDate: new Date("2026-08-18T00:00:00.000Z"),
      startTime: new Date("2026-08-18T06:30:00.000Z"),
      purpose: "Risk survey",
      discussion: "Engineering project phases and insurance requirements.",
      customerRequirements: "Contractors all risk with third-party liability.",
      result: "Positive",
      nextAction: "Send final quotation",
      nextFollowUpAt: new Date("2026-08-20T07:30:00.000Z"),
    },
  });

  await prisma.task.create({
    data: {
      title: "Prepare engineering quotation follow-up",
      description: "Development seed task for CRM workflow.",
      leadId: lead.id,
      companyId: company.id,
      opportunityId: opportunity.id,
      assignedToId: salesUser.id,
      createdById: superAdmin.id,
      priority: "HIGH",
      status: "TODO",
      dueAt: new Date("2026-08-21T09:00:00.000Z"),
    },
  });

  await prisma.activity.create({
    data: {
      type: "LEAD_CREATED",
      title: "Development lead created",
      description: "Safe fictional seed activity.",
      userId: salesUser.id,
      leadId: lead.id,
      companyId: company.id,
      contactId: contact.id,
      opportunityId: opportunity.id,
      metadata: { seed: true },
    },
  });

  await prisma.notification.create({
    data: {
      userId: salesUser.id,
      type: "FOLLOW_UP_DUE",
      title: "Follow-up due",
      message: "Development follow-up is scheduled for Al-Rafidain Contracting.",
      link: "/follow-ups",
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
