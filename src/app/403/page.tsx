import { AppShell } from "@/components/layout/app-shell";
import { ErrorStatePage } from "@/components/crm/crm-pages";

export default function Page() {
  return <AppShell><ErrorStatePage type="permission" /></AppShell>;
}
