import { redirect } from "next/navigation";

// 데모 첫 화면은 연간 결산 (04_화면설계서.md SCR-10)
export default function DemoHome() {
  redirect("/demo/report");
}
