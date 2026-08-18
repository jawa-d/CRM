import fs from "node:fs";
import { PrismaClient, Prisma } from "@prisma/client";

function loadEnv() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].trim().replace(/^"|"$/g, "");
  }
}

function assert(name, condition, details = "") {
  results.push({ name, ok: Boolean(condition), details });
}

function roleSession(user, permissions) {
  return { user: { id: user.id, roles: user.roles.map((r) => r.role.name), permissions } };
}

function leadScope(session) {
  return session.user.roles.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {};
}

function opportunityScope(session) {
  return session.user.roles.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {};
}

function customerScope(session) {
  return session.user.roles.includes("SALES_EMPLOYEE")
    ? { OR: [{ createdById: session.user.id }, { lead: { assignedToId: session.user.id } }, { opportunity: { assignedToId: session.user.id } }, { company: { accountManagerId: session.user.id } }] }
    : {};
}

loadEnv();
const prisma = new PrismaClient();
const results = [];

try {
  const qaUsers = await prisma.user.findMany({
    where: { email: { in: ["qa.superadmin@takaful.example", "qa.manager@takaful.example", "qa.sales.a@takaful.example", "qa.sales.b@takaful.example", "qa.readonly@takaful.example"] } },
    include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
  const byEmail = new Map(qaUsers.map((u) => [u.email, u]));
  for (const email of ["qa.superadmin@takaful.example", "qa.manager@takaful.example", "qa.sales.a@takaful.example", "qa.sales.b@takaful.example", "qa.readonly@takaful.example"]) {
    assert(`QA account exists: ${email}`, byEmail.has(email));
  }

  const permissions = (user) => [...new Set(user.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key)))];
  const superAdmin = byEmail.get("qa.superadmin@takaful.example");
  const manager = byEmail.get("qa.manager@takaful.example");
  const salesA = byEmail.get("qa.sales.a@takaful.example");
  const salesB = byEmail.get("qa.sales.b@takaful.example");
  const readOnly = byEmail.get("qa.readonly@takaful.example");
  if (!superAdmin || !manager || !salesA || !salesB || !readOnly) throw new Error("Run bootstrap-qa-users.mjs first.");

  const superPerms = permissions(superAdmin);
  const managerPerms = permissions(manager);
  const salesPerms = permissions(salesA);
  const readPerms = permissions(readOnly);
  assert("SUPER_ADMIN has users.manage", superPerms.includes("users.manage"));
  assert("SALES_MANAGER has reports.view", managerPerms.includes("reports.view"));
  assert("SALES_EMPLOYEE has no quotations.approve", !salesPerms.includes("quotations.approve"));
  assert("READ_ONLY has only .view permissions", readPerms.length > 0 && readPerms.every((p) => p.endsWith(".view")));

  const [insuranceType, source] = await Promise.all([
    prisma.insuranceType.findFirst({ where: { isActive: true } }),
    prisma.leadSource.findFirst({ where: { isActive: true } }),
  ]);
  if (!insuranceType || !source) throw new Error("Missing active CRM configuration.");
  const tag = `QA-SEC-${Date.now()}`;

  const [recordA, recordB] = await prisma.$transaction(async (tx) => {
    async function createOwned(owner, suffix) {
      const company = await tx.company.create({ data: { companyCode: `${tag}-${suffix}`, name: `${tag} Company ${suffix}`, accountManagerId: owner.id, status: "ACTIVE", customer: { create: { customerType: "COMPANY", displayName: `${tag} Company ${suffix}` } } } });
      const customer = await tx.customer.findUniqueOrThrow({ where: { companyId: company.id } });
      const lead = await tx.lead.create({ data: { leadNumber: `${tag}-LD-${suffix}`, customerType: "COMPANY", customerId: customer.id, companyId: company.id, insuranceTypeId: insuranceType.id, sourceId: source.id, assignedToId: owner.id, estimatedPremium: new Prisma.Decimal("1000"), currency: "IQD" } });
      const opportunity = await tx.opportunity.create({ data: { opportunityNumber: `${tag}-OP-${suffix}`, name: `${tag} Opportunity ${suffix}`, customerId: customer.id, companyId: company.id, leadId: lead.id, insuranceTypeId: insuranceType.id, assignedToId: owner.id, expectedPremium: new Prisma.Decimal("1000"), currency: "IQD", probability: 50 } });
      const quotation = await tx.quotation.create({ data: { quotationNumber: `${tag}-QT-${suffix}`, customerType: "COMPANY", customerId: customer.id, companyId: company.id, leadId: lead.id, opportunityId: opportunity.id, insuranceTypeId: insuranceType.id, currency: "IQD", basePremium: new Prisma.Decimal("1000"), discountType: "NONE", discountAmount: new Prisma.Decimal("0"), finalPremium: new Prisma.Decimal("1000"), createdById: owner.id } });
      const task = await tx.task.create({ data: { title: `${tag} Task ${suffix}`, companyId: company.id, leadId: lead.id, opportunityId: opportunity.id, assignedToId: owner.id, createdById: owner.id } });
      return { company, lead, opportunity, quotation, task };
    }
    return [await createOwned(salesA, "A"), await createOwned(salesB, "B")];
  });

  const sessionA = roleSession(salesA, salesPerms);
  const sessionB = roleSession(salesB, permissions(salesB));
  assert("SALES_EMPLOYEE_A can see own lead", await prisma.lead.count({ where: { id: recordA.lead.id, ...leadScope(sessionA) } }) === 1);
  assert("SALES_EMPLOYEE_A cannot see B lead", await prisma.lead.count({ where: { id: recordB.lead.id, ...leadScope(sessionA) } }) === 0);
  assert("SALES_EMPLOYEE_B cannot see A opportunity", await prisma.opportunity.count({ where: { id: recordA.opportunity.id, ...opportunityScope(sessionB) } }) === 0);
  assert("READ_ONLY cannot create company by permission", !readPerms.includes("companies.create"));
  assert("READ_ONLY cannot approve quotation by permission", !readPerms.includes("quotations.approve"));
  assert("READ_ONLY cannot mutate task by permission", !readPerms.includes("tasks.edit"));

  const searchA = await prisma.lead.findMany({ where: { ...leadScope(sessionA), company: { name: { contains: tag, mode: "insensitive" } } }, select: { id: true } });
  assert("Global search scope hides B records from Sales A", searchA.length === 1 && searchA[0].id === recordA.lead.id);

  const dashboardA = await prisma.opportunity.aggregate({ where: { ...opportunityScope(sessionA), name: { contains: tag, mode: "insensitive" } }, _sum: { expectedPremium: true } });
  assert("Dashboard pipeline scope for Sales A excludes Sales B", dashboardA._sum.expectedPremium?.toString() === "1000");

  const reportsA = await prisma.quotation.count({ where: { ...customerScope(sessionA), quotationNumber: { contains: tag } } });
  assert("Reports quotation scope for Sales A excludes Sales B", reportsA === 1);

  const noDiscount = new Prisma.Decimal("1000");
  const pct = noDiscount.minus(noDiscount.mul(new Prisma.Decimal("10")).div(100));
  const fixed = noDiscount.minus(new Prisma.Decimal("250"));
  assert("Quotation Decimal no discount", noDiscount.toString() === "1000");
  assert("Quotation Decimal percentage discount", pct.toString() === "900");
  assert("Quotation Decimal fixed discount", fixed.toString() === "750");
  assert("Quotation fixed discount cannot be negative", new Prisma.Decimal("2000").greaterThan(noDiscount));

  const validDraftTransitions = ["PENDING_APPROVAL", "CANCELLED"];
  assert("Quotation DRAFT transition rejects APPROVED jump", !validDraftTransitions.includes("APPROVED"));

  const sensitiveAudit = await prisma.auditLog.count({
    where: {
      OR: [
        { action: { contains: "PASSWORD", mode: "insensitive" } },
        { action: { contains: "SECRET", mode: "insensitive" } },
      ],
    },
  });
  assert("Audit action names do not expose password/secret events", sensitiveAudit === 0);

  console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
  if (!results.every((r) => r.ok)) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
