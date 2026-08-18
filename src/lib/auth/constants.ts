export const LOGIN_FAILURE_LIMIT = 5;
export const LOGIN_LOCK_MINUTES = 15;
export const PASSWORD_MIN_LENGTH = 12;

export const publicRoutes = ["/login", "/forgot-password", "/404"];
export const authRoutes = ["/api/auth"];

export const routePermissions: Record<string, string> = {
  "/dashboard": "dashboard.view",
  "/leads": "leads.view",
  "/companies": "companies.view",
  "/contacts": "contacts.view",
  "/opportunities": "opportunities.view",
  "/pipeline": "opportunities.view",
  "/quotations": "quotations.view",
  "/follow-ups": "followups.view",
  "/visits": "visits.view",
  "/tasks": "tasks.view",
  "/reports": "reports.view",
  "/notifications": "dashboard.view",
  "/users": "users.view",
  "/roles": "roles.view",
  "/audit": "audit.view",
  "/settings": "settings.view",
  "/profile": "dashboard.view",
};
