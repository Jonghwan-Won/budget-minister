import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/features/guide/GuideView";

export const metadata: Metadata = { title: "UI 가이드 · 가계부장관" };

// 공통 UI 살아 있는 견본 (frontend/UI_GUIDE.md). 개발 중에만 열린다.
export default function GuidePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <GuideView />;
}
