import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { LedgerScopeProvider, LedgerSwitch } from "@/components/ledger-scope";
import { TopTabs } from "@/components/TopTabs";
import { Button } from "@/components/ui/button";

// 더미 데이터 데모(/demo): 백엔드 없이 src/mocks로 전체 화면을 보여 준다. 실제 화면은 src/app/(app).
// 화면 틀: 굵은 상단 괘선 → 제목 + 가계부 전환 → 탭 (04_화면설계서.md 1절)
const SHOW_GUIDE = process.env.NODE_ENV !== "production";

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <LedgerScopeProvider>
      <AppHeader
        home="/demo"
        meta={[
          <b key="demo" className="text-signal">데모</b>,
          "더미 데이터",
          "철수로 로그인",
          <span key="period" className="num">2026-01-01 ~ 12-31</span>,
          <Link key="real" href="/ledger" className="font-bold text-ink underline">
            내 실제 가계부로
          </Link>,
        ]}
        actions={
          <>
            <LedgerSwitch />
            <Button asChild variant="outline" size="sm">
              <Link href="/demo/settings">설정</Link>
            </Button>
            {SHOW_GUIDE && (
              <Button asChild variant="outline" size="sm">
                <Link href="/guide">UI 가이드</Link>
              </Button>
            )}
          </>
        }
      >
        <TopTabs base="/demo" />
      </AppHeader>
      <main>{children}</main>
    </LedgerScopeProvider>
  );
}
