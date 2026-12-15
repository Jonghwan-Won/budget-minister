import type { Metadata } from "next";
import { CategoriesView } from "@/features/categories/CategoriesView";

export const metadata: Metadata = { title: "항목 관리 · 가계부장관" };

export default function CategoriesPage() {
  return <CategoriesView />;
}
