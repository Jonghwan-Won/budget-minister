import type { Metadata } from "next";
import { SectionTitle } from "@/components/kit";

export const metadata: Metadata = { title: "설정 · 가계부장관" };

const SECTIONS = [
  ["구성원", "FR-AUTH-03"],
  ["로그인한 기기", "FR-AUTH-07"],
  ["허용 목록 (관리자)", "FR-AUTH-06"],
  ["데이터 내보내기", "FR-DATA-01"],
] as const;

// SCR-60 설정 — 백엔드 연결 후 채움
export default function SettingsPage() {
  return (
    <div className="band grid gap-8 md:grid-cols-2">
      {SECTIONS.map(([title, ref]) => (
        <section key={title}>
          <SectionTitle>{title}</SectionTitle>
          <div className="grid min-h-[140px] place-items-center bg-soft p-4 text-center text-sm text-mut">준비 중 · {ref}</div>
        </section>
      ))}
    </div>
  );
}
