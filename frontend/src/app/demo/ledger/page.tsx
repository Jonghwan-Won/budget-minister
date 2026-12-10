import type { Metadata } from "next";
import { LedgerView } from "@/demo/ledger/LedgerView";

export const metadata: Metadata = { title: "내역 · 가계부장관" };

export default function LedgerPage() {
  return <LedgerView />;
}
