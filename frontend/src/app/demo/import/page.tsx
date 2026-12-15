import type { Metadata } from "next";
import { ImportView } from "@/demo/import/ImportView";

export const metadata: Metadata = { title: "엑셀 가져오기 · 가계부장관" };

export default function ImportPage() {
  return <ImportView />;
}
