import type { Metadata } from "next";
import { SettingsView } from "@/features/settings/SettingsView";

export const metadata: Metadata = { title: "설정 · 가계부장관" };

// SCR-60 설정 (04_화면설계서.md 6-1절)
export default function SettingsPage() {
  return <SettingsView />;
}
