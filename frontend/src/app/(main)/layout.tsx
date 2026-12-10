import Link from "next/link";
import { LedgerScopeProvider, LedgerSwitch } from "@/components/ledger-scope";
import { TopTabs } from "@/components/TopTabs";

// 로그인 후 화면 공통 틀: 굵은 상단 괘선 → 제목 + 가계부 전환 → 탭 (04_화면설계서.md 1절)
export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <LedgerScopeProvider>
      <header className="border-t-[10px] border-line">
        <div className="band flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-0!">
          <div>
            <h1 className="m-0 text-[clamp(30px,5vw,48px)] leading-[1.05] font-black tracking-tight">가계부장관</h1>
            <div className="text-[13px] text-mut">더미 데이터 화면 · 철수로 로그인 · 2026-11-01 ~ 12-09 (백엔드 연결 전)</div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <LedgerSwitch />
            <Link href="/settings" className="text-sm font-bold text-mut">
              설정
            </Link>
          </div>
        </div>
        <div className="band py-0!">
          <TopTabs />
        </div>
      </header>
      <main>{children}</main>
    </LedgerScopeProvider>
  );
}
