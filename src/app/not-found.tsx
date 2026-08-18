import { AppShell } from "@/components/layout/app-shell";
import { ErrorStatePage } from "@/components/crm/crm-pages";

export default function NotFound() {
  return <AppShell><ErrorStatePage type="404" /></AppShell>;
}
