import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/rbac";

export async function requireLeadAccess(leadId: string, permission = "leads.view") {
  const session = await requirePermission(permission);
  const roles = session.user.roles ?? [];
  if (roles.includes("SALES_EMPLOYEE")) {
    const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { assignedToId: true } });
    if (lead?.assignedToId !== session.user.id) redirect("/403");
  }
  return session;
}

export async function requireOpportunityAccess(opportunityId: string, permission = "opportunities.view") {
  const session = await requirePermission(permission);
  if (session.user.roles?.includes("SALES_EMPLOYEE")) {
    const opportunity = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { assignedToId: true } });
    if (opportunity?.assignedToId !== session.user.id) redirect("/403");
  }
  return session;
}

export async function requireTaskAccess(taskId: string, permission = "tasks.view") {
  const session = await requirePermission(permission);
  if (session.user.roles?.includes("SALES_EMPLOYEE")) {
    const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assignedToId: true, createdById: true } });
    if (task?.assignedToId !== session.user.id && task?.createdById !== session.user.id) redirect("/403");
  }
  return session;
}

export function leadOwnershipWhere(session: { user: { id: string; roles?: string[] } }) {
  return session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {};
}

export function assignedOwnershipWhere(session: { user: { id: string; roles?: string[] } }) {
  return session.user.roles?.includes("SALES_EMPLOYEE") ? { assignedToId: session.user.id } : {};
}

export function employeeOwnershipWhere(session: { user: { id: string; roles?: string[] } }) {
  return session.user.roles?.includes("SALES_EMPLOYEE") ? { employeeId: session.user.id } : {};
}

export function createdOrAssignedTaskWhere(session: { user: { id: string; roles?: string[] } }) {
  return session.user.roles?.includes("SALES_EMPLOYEE")
    ? { OR: [{ assignedToId: session.user.id }, { createdById: session.user.id }] }
    : {};
}

export function customerScopedWhere(session: { user: { id: string; roles?: string[] } }) {
  return session.user.roles?.includes("SALES_EMPLOYEE")
    ? {
        OR: [
          { assignedToId: session.user.id },
          { lead: { assignedToId: session.user.id } },
          { opportunity: { assignedToId: session.user.id } },
          { company: { accountManagerId: session.user.id } },
        ],
      }
    : {};
}
