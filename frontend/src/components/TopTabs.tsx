"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabTriggerClass } from "@/components/ui/tabs";

export type TopTab = { href: string; label: string };

/** 전체 화면(더미 /demo 기준). 실제 화면은 백엔드가 준비된 것만 넘긴다 */
export const ALL_TABS: TopTab[] = [
  { href: "/report", label: "연간" },
  { href: "/month", label: "월간" },
  { href: "/ledger", label: "내역" },
  { href: "/categories", label: "항목 관리" },
  { href: "/import", label: "엑셀 가져오기" },
];

export function TopTabs({ base = "", tabs = ALL_TABS }: { base?: string; tabs?: TopTab[] }) {
  const pathname = usePathname();
  return (
    <nav
      className="mt-[18px] flex overflow-x-auto overflow-y-hidden border-b-2 border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="주요 화면"
    >
      {tabs.map((tab) => {
        const href = `${base}${tab.href}`;
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} className={tabTriggerClass} aria-current={current ? "page" : undefined}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
