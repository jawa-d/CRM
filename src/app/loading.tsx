import { AppShell } from "@/components/layout/app-shell";
import { SkeletonPage } from "@/components/crm/crm-pages";

export default function Loading() {
  return <AppShell><SkeletonPage /></AppShell>;
}
