"use client";

import { AppShell } from "@/components/layout/app-shell";
import { ErrorStatePage } from "@/components/crm/crm-pages";

export default function Error() {
  return <AppShell><ErrorStatePage type="error" /></AppShell>;
}
