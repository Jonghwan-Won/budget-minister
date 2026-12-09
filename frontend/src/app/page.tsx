import { redirect } from "next/navigation";

// 기본 화면은 연간 결산 (04_화면설계서.md SCR-10)
export default function Home() {
  redirect("/report");
}
