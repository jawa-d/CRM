"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";
import { requireLeadAccess, requireOpportunityAccess, requireTaskAccess } from "@/lib/crm/permissions";

const schema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).optional(),
  leadId: z.string().optional().or(z.literal("")),
  companyId: z.string().optional().or(z.literal("")),
  opportunityId: z.string().optional().or(z.literal("")),
  assignedToId: z.string().optional().or(z.literal("")),
  priority: z.enum(["LOW","MEDIUM","HIGH","URGENT"]),
  status: z.enum(["TODO","IN_PROGRESS","COMPLETED","CANCELLED"]),
  dueAt: z.string().optional(),
});

async function validateRefs(data: z.infer<typeof schema>) {
  if (data.leadId) await requireLeadAccess(data.leadId, "tasks.view");
  if (data.opportunityId) await requireOpportunityAccess(data.opportunityId, "tasks.view");
  const [company, assignedTo] = await Promise.all([
    data.companyId ? prisma.company.findUnique({ where: { id: data.companyId }, select: { id: true } }) : null,
    data.assignedToId ? prisma.user.findFirst({ where: { id: data.assignedToId, status: "ACTIVE" }, select: { id: true } }) : null,
  ]);
  if (data.companyId && !company) return null;
  if (data.assignedToId && !assignedTo) return null;
  return true;
}

function taskData(data: z.infer<typeof schema>, userId: string) {
  return {
    title: data.title,
    description: data.description || null,
    leadId: data.leadId || null,
    companyId: data.companyId || null,
    opportunityId: data.opportunityId || null,
    assignedToId: data.assignedToId || userId,
    priority: data.priority,
    status: data.status,
    dueAt: data.dueAt ? new Date(data.dueAt) : null,
    completedAt: data.status === "COMPLETED" ? new Date() : null,
  };
}

export async function createTaskAction(formData: FormData) {
  const session = await requirePermission("tasks.create");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !(await validateRefs(parsed.data))) return;
  await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({ data: { ...taskData(parsed.data, session.user.id), createdById: session.user.id } });
    await tx.activity.create({ data: { type: "TASK_CREATED", title: "Task created", userId: session.user.id, leadId: created.leadId, companyId: created.companyId, opportunityId: created.opportunityId, metadata: { taskId: created.id, title: created.title } } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "TASK_CREATED", entityType: "Task", entityId: created.id, newValues: { assignedToId: created.assignedToId, status: created.status } } });
    if (created.assignedToId && created.assignedToId !== session.user.id) await tx.notification.create({ data: { userId: created.assignedToId, type: "TASK_ASSIGNED", title: "Task assigned", message: created.title, link: "/tasks" } });
  });
  revalidatePath("/tasks");
}

export async function updateTaskAction(formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !parsed.data.id) return;
  const session = await requireTaskAccess(parsed.data.id, "tasks.edit");
  if (!(await validateRefs(parsed.data))) return;
  await prisma.$transaction(async (tx) => {
    const old = await tx.task.findUnique({ where: { id: parsed.data.id }, select: { status: true, assignedToId: true } });
    const updated = await tx.task.update({ where: { id: parsed.data.id }, data: taskData(parsed.data, session.user.id) });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "TASK_UPDATED", entityType: "Task", entityId: updated.id, oldValues: old ?? undefined, newValues: { assignedToId: updated.assignedToId, status: updated.status } } });
  });
  revalidatePath("/tasks");
}

export async function changeTaskStatusAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["TODO","IN_PROGRESS","COMPLETED","CANCELLED"].includes(status)) return;
  const session = await requireTaskAccess(id, "tasks.edit");
  await prisma.$transaction(async (tx) => {
    const old = await tx.task.findUnique({ where: { id }, select: { status: true } });
    const updated = await tx.task.update({ where: { id }, data: { status: status as never, completedAt: status === "COMPLETED" ? new Date() : null } });
    await tx.auditLog.create({ data: { userId: session.user.id, action: "TASK_STATUS_CHANGED", entityType: "Task", entityId: id, oldValues: old ?? undefined, newValues: { status } } });
    if (status === "COMPLETED") await tx.activity.create({ data: { type: "STATUS_CHANGED", title: "Task completed", userId: session.user.id, leadId: updated.leadId, companyId: updated.companyId, opportunityId: updated.opportunityId, metadata: { taskId: id } } });
  });
  revalidatePath("/tasks");
}
