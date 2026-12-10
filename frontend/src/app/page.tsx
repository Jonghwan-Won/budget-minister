import { redirect } from "next/navigation";

// 실제 가계부 첫 화면: 지금은 내역(연간·월간은 백엔드 집계 API 뒤에 — 미리보기는 /demo)
export default function Home() {
  redirect("/ledger");
}
