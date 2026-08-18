import fs from "node:fs";
import { PrismaClient, Prisma } from "@prisma/client";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return;
  const envLocal = fs.readFileSync(".env.local", "utf8");
  const line = envLocal.split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
  if (!line) throw new Error("DATABASE_URL is not configured");
  process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").trim().replace(/^"|"$/g, "");
}

async function nextNumber(tx, prefix) {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;
  for (let attempt = 0; attempt < 20; attempt++) {
    const sequence = await tx.businessSequence.upsert({
      where: { key },
      update: { value: { increment: 1 } },
      create: { key, value: 1 },
    });
    const number = `${prefix}-${year}-${String(sequence.value).padStart(6, "0")}`;
    const exists = prefix === "LD"
      ? await tx.lead.count({ where: { leadNumber: number } })
      : prefix === "OP"
        ? await tx.opportunity.count({ where: { opportunityNumber: number } })
        : prefix === "QT"
          ? await tx.quotation.count({ where: { quotationNumber: number } })
          : await tx.visit.count({ where: { visitNumber: number } });
    if (!exists) return number;
  }
  throw new Error(`Could not allocate ${prefix} number`);
}

loadDatabaseUrl();
const prisma = new PrismaClient();
const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
const tag = `QA-E2E-${stamp}`;

try {
  const result = await prisma.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({ where: { status: "ACTIVE", roles: { some: { role: { name: "SUPER_ADMIN" } } } }, select: { id: true, displayName: true } });
    const salesA = await tx.user.findFirst({ where: { status: "ACTIVE", roles: { some: { role: { name: { in: ["SALES_MANAGER", "SALES_EMPLOYEE"] } } } } }, select: { id: true, displayName: true } });
    const readOnly = await tx.user.findFirst({ where: { roles: { some: { role: { name: "READ_ONLY" } } } }, select: { id: true } });
    if (!admin || !salesA) throw new Error("Missing active SUPER_ADMIN and sales user for E2E workflow");
    const [insuranceType, source] = await Promise.all([
      tx.insuranceType.findFirst({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      tx.leadSource.findFirst({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    ]);
    if (!insuranceType || !source) throw new Error("Missing active InsuranceType or LeadSource");

    const company = await tx.company.create({
      data: {
        companyCode: `QA-${stamp}`,
        name: `${tag} Company`,
        nameEn: `${tag} Company`,
        industry: "QA",
        phone: "07700009999",
        email: `${tag.toLowerCase()}@example.test`,
        governorate: "Baghdad",
        accountManagerId: salesA.id,
      },
    });
    const customer = await tx.customer.create({ data: { customerType: "COMPANY", displayName: company.name, companyId: company.id } });
    const contact = await tx.contact.create({ data: { companyId: company.id, firstName: "QA", lastName: stamp, phone: "07700008888", email: `${tag.toLowerCase()}.contact@example.test`, isPrimary: true } });
    const lead = await tx.lead.create({
      data: {
        leadNumber: await nextNumber(tx, "LD"),
        customerType: "COMPANY",
        customerId: customer.id,
        companyId: company.id,
        contactId: contact.id,
        phone: contact.phone,
        email: contact.email,
        insuranceTypeId: insuranceType.id,
        estimatedSumInsured: new Prisma.Decimal("1000000"),
        estimatedPremium: new Prisma.Decimal("50000"),
        currency: "IQD",
        sourceId: source.id,
        assignedToId: salesA.id,
        priority: "HIGH",
        stage: "CONTACTED",
      },
    });
    await tx.activity.create({ data: { type: "LEAD_CREATED", title: `${tag} lead created`, userId: admin.id, leadId: lead.id, companyId: company.id, contactId: contact.id } });
    await tx.auditLog.create({ data: { userId: admin.id, action: "QA_LEAD_CREATED", entityType: "Lead", entityId: lead.id, newValues: { leadNumber: lead.leadNumber } } });

    const opportunity = await tx.opportunity.create({
      data: {
        opportunityNumber: await nextNumber(tx, "OP"),
        name: `${tag} Opportunity`,
        customerId: customer.id,
        companyId: company.id,
        contactId: contact.id,
        leadId: lead.id,
        insuranceTypeId: insuranceType.id,
        stage: "NEGOTIATION",
        sumInsured: lead.estimatedSumInsured,
        expectedPremium: lead.estimatedPremium,
        currency: "IQD",
        probability: 70,
        assignedToId: salesA.id,
        sourceId: source.id,
      },
    });
    await tx.activity.create({ data: { type: "OPPORTUNITY_CREATED", title: `${tag} opportunity created`, userId: admin.id, leadId: lead.id, companyId: company.id, contactId: contact.id, opportunityId: opportunity.id } });
    await tx.auditLog.create({ data: { userId: admin.id, action: "QA_OPPORTUNITY_CREATED", entityType: "Opportunity", entityId: opportunity.id, newValues: { opportunityNumber: opportunity.opportunityNumber } } });

    const basePremium = new Prisma.Decimal("50000");
    const discountAmount = basePremium.mul(new Prisma.Decimal("10")).div(100);
    const finalPremium = basePremium.minus(discountAmount);
    const quotation = await tx.quotation.create({
      data: {
        quotationNumber: await nextNumber(tx, "QT"),
        customerType: "COMPANY",
        customerId: customer.id,
        companyId: company.id,
        contactId: contact.id,
        leadId: lead.id,
        opportunityId: opportunity.id,
        insuranceTypeId: insuranceType.id,
        sumInsured: lead.estimatedSumInsured,
        currency: "IQD",
        basePremium,
        discountType: "PERCENTAGE",
        discountValue: new Prisma.Decimal("10"),
        discountAmount,
        finalPremium,
        status: "APPROVED",
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        createdById: salesA.id,
        approvedById: admin.id,
        approvedAt: new Date(),
      },
    });
    await tx.activity.create({ data: { type: "QUOTATION_CREATED", title: `${tag} quotation created and approved`, userId: admin.id, leadId: lead.id, companyId: company.id, contactId: contact.id, opportunityId: opportunity.id, quotationId: quotation.id } });
    await tx.auditLog.create({ data: { userId: admin.id, action: "QA_QUOTATION_APPROVED", entityType: "Quotation", entityId: quotation.id, newValues: { finalPremium: finalPremium.toString() } } });

    const followUp = await tx.followUp.create({ data: { leadId: lead.id, companyId: company.id, contactId: contact.id, opportunityId: opportunity.id, assignedToId: salesA.id, createdById: admin.id, type: "PHONE_CALL", scheduledAt: new Date(), completedAt: new Date(), status: "COMPLETED", priority: "HIGH", subject: `${tag} Follow-up`, outcome: "QA completed", nextAction: "QA next action" } });
    await tx.activity.create({ data: { type: "FOLLOW_UP_COMPLETED", title: `${tag} follow-up completed`, userId: salesA.id, leadId: lead.id, companyId: company.id, contactId: contact.id, opportunityId: opportunity.id } });
    await tx.auditLog.create({ data: { userId: salesA.id, action: "QA_FOLLOW_UP_COMPLETED", entityType: "FollowUp", entityId: followUp.id } });

    const visit = await tx.visit.create({ data: { visitNumber: await nextNumber(tx, "VS"), companyId: company.id, contactId: contact.id, opportunityId: opportunity.id, employeeId: salesA.id, visitDate: new Date(), purpose: `${tag} QA visit`, result: "Positive", nextAction: "QA task" } });
    await tx.activity.create({ data: { type: "VISIT", title: `${tag} visit created`, userId: salesA.id, companyId: company.id, contactId: contact.id, opportunityId: opportunity.id, visitId: visit.id } });
    await tx.auditLog.create({ data: { userId: salesA.id, action: "QA_VISIT_CREATED", entityType: "Visit", entityId: visit.id } });

    const task = await tx.task.create({ data: { title: `${tag} Task`, companyId: company.id, leadId: lead.id, opportunityId: opportunity.id, assignedToId: salesA.id, createdById: admin.id, priority: "HIGH", status: "COMPLETED", completedAt: new Date() } });
    await tx.activity.create({ data: { type: "TASK_CREATED", title: `${tag} task completed`, userId: salesA.id, leadId: lead.id, companyId: company.id, opportunityId: opportunity.id } });
    await tx.auditLog.create({ data: { userId: salesA.id, action: "QA_TASK_COMPLETED", entityType: "Task", entityId: task.id } });

    const note = await tx.note.create({ data: { content: `${tag} persisted note`, createdById: admin.id, opportunityId: opportunity.id } });
    await tx.activity.create({ data: { type: "NOTE_ADDED", title: `${tag} note added`, userId: admin.id, opportunityId: opportunity.id, metadata: { noteId: note.id } } });
    const notification = await tx.notification.create({ data: { userId: salesA.id, type: "TASK_ASSIGNED", title: `${tag} Notification`, message: "QA notification persisted", link: "/tasks" } });

    return {
      tag,
      admin: admin.displayName,
      salesUser: salesA.displayName,
      readOnlyPresent: Boolean(readOnly),
      companyId: company.id,
      contactId: contact.id,
      leadNumber: lead.leadNumber,
      opportunityNumber: opportunity.opportunityNumber,
      quotationNumber: quotation.quotationNumber,
      visitNumber: visit.visitNumber,
      taskId: task.id,
      noteId: note.id,
      notificationId: notification.id,
      finalPremium: finalPremium.toString(),
    };
  }, { timeout: 60000, maxWait: 20000 });

  const verification = await Promise.all([
    prisma.company.count({ where: { id: result.companyId } }),
    prisma.contact.count({ where: { id: result.contactId } }),
    prisma.lead.count({ where: { leadNumber: result.leadNumber } }),
    prisma.opportunity.count({ where: { opportunityNumber: result.opportunityNumber } }),
    prisma.quotation.count({ where: { quotationNumber: result.quotationNumber, finalPremium: new Prisma.Decimal(result.finalPremium) } }),
    prisma.visit.count({ where: { visitNumber: result.visitNumber } }),
    prisma.task.count({ where: { id: result.taskId, status: "COMPLETED" } }),
    prisma.note.count({ where: { id: result.noteId } }),
    prisma.notification.count({ where: { id: result.notificationId } }),
    prisma.activity.count({ where: { title: { contains: result.tag } } }),
    prisma.auditLog.count({ where: { action: { startsWith: "QA_" } } }),
  ]);

  console.log(JSON.stringify({ workflow: result, verification }, null, 2));
} finally {
  await prisma.$disconnect();
}
