import type { Metadata } from "next";
import { ReportView } from "@/features/report/ReportView";

export const metadata: Metadata = { title: "연간 · 가계부장관" };

export default function ReportPage() {
  return <ReportView />;
}
