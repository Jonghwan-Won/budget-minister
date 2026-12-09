"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./TopTabs.module.css";

const TABS = [
  { href: "/report", label: "연간" },
  { href: "/month", label: "월간" },
  { href: "/ledger", label: "내역" },
  { href: "/categories", label: "항목 관리" },
  { href: "/import", label: "엑셀 가져오기" },
] as const;

export function TopTabs() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="주요 화면">
      {TABS.map((tab) => {
        const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link key={tab.href} href={tab.href} className={styles.tab} aria-current={current ? "page" : undefined}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
