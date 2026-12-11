import Link from "next/link";
import { TopTabs } from "@/components/TopTabs";

// 실제 가계부(백엔드 연결). 백엔드가 준비된 화면만 탭에 둔다 — 나머지는 /demo에서 미리 본다.
// 지금은 로그인 없이 로컬 사용자 한 명("나")으로 동작한다(dev 프로필, 이 PC 전용).
const TABS = [
  { href: "/report", label: "연간" },
  { href: "/month", label: "월간" },
  { href: "/ledger", label: "내역" },
  { href: "/import", label: "엑셀 가져오기" },
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-t-[10px] border-line">
        <div className="band flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-0!">
          <div>
            <h1 className="m-0 text-[clamp(30px,5vw,48px)] leading-[1.05] font-black tracking-tight">가계부장관</h1>
            <div className="text-[13px] text-mut">내 가계부 · 로그인 전 로컬 모드(이 PC에서만)</div>
          </div>
          <Link href="/demo" className="text-sm font-bold text-mut">
            데모 보기
          </Link>
        </div>
        <div className="band py-0!">
          <TopTabs tabs={TABS} />
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
