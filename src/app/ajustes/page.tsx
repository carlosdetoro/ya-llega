import type { Metadata } from "next";
import { AccessibilitySettings } from "@/components/accessibility-settings";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <div className="pb-4">
      <h1 className="mb-4 px-1 text-[28px] brand-title">Ajustes</h1>
      <AccessibilitySettings />
    </div>
  );
}
