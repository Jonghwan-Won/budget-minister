import Link from "next/link";
import { LedgerScopeProvider, LedgerSwitch } from "@/components/ledger-scope";
import { TopTabs } from "@/components/TopTabs";

// 더미 데이터 데모(/demo): 백엔드 없이 src/mocks로 전체 화면을 보여 준다. 실제 화면은 src/app/(app).
// 화면 틀: 굵은 상단 괘선 → 제목 + 가계부 전환 → 탭 (04_화면설계서.md 1절)
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <LedgerScopeProvider>
      <header className="border-t-[10px] border-line">
        <div className="band flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-0!">
          <div>
            <h1 className="m-0 text-[clamp(30px,5vw,48px)] leading-[1.05] font-black tracking-tight">가계부장관</h1>
            <div className="text-[13px] text-mut">
              <b className="text-signal">데모</b> · 더미 데이터 · 철수로 로그인 · 2026-11-01 ~ 12-09 ·{" "}
              <Link href="/ledger" className="font-bold text-ink underline">
                내 실제 가계부로
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <LedgerSwitch />
            <Link href="/demo/settings" className="text-sm font-bold text-mut">
              설정
            </Link>
          </div>
        </div>
        <div className="band py-0!">
          <TopTabs base="/demo" />
        </div>
      </header>
      <main>{children}</main>
    </LedgerScopeProvider>
  );
}
