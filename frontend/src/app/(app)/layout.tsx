import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { TopTabs, type TopTab } from "@/components/TopTabs";
import { Button } from "@/components/ui/button";

// 실제 가계부(백엔드 연결). 백엔드가 준비된 화면만 탭에 둔다 — 나머지는 /demo에서 미리 본다.
// 지금은 로그인 없이 로컬 사용자 한 명("나")으로 동작한다(dev 프로필, 이 PC 전용).
const TABS: TopTab[] = [
  { href: "/report", label: "연간" },
  { href: "/month", label: "월간" },
  { href: "/ledger", label: "내역" },
  { href: "/categories", label: "항목 관리", short: "항목" },
  { href: "/import", label: "엑셀 가져오기", short: "가져오기" },
];

/** UI 가이드(/guide)는 개발 서버에서만 열리므로 바로가기도 개발 중에만 보인다 */
const SHOW_GUIDE = process.env.NODE_ENV !== "production";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <AppHeader
        meta={["내 가계부", "로그인 전 로컬 모드", "이 PC에서만"]}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/demo">데모 보기</Link>
            </Button>
            {SHOW_GUIDE && (
              <Button asChild variant="outline" size="sm">
                <Link href="/guide">UI 가이드</Link>
              </Button>
            )}
          </>
        }
      >
        <TopTabs tabs={TABS} />
      </AppHeader>
      <main>{children}</main>
    </>
  );
}
