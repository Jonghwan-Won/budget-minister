import type { Metadata } from "next";
import { MonthView } from "@/features/month/MonthView";

export const metadata: Metadata = { title: "월간 · 가계부장관" };

export default function MonthPage() {
  return <MonthView />;
}
