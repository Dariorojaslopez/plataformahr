import type { Metadata } from "next";
import { MaintenanceScreen } from "@/components/maintenance/maintenance-screen";

export const metadata: Metadata = {
  title: "Sistema en mantenimiento",
  description: "Talentgrowthos está en mantenimiento.",
};

export default function MaintenancePage() {
  return <MaintenanceScreen />;
}
