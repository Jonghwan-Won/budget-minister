"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { tabTriggerClass } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/** short = 좁은 화면(640px 미만)에서 쓸 짧은 이름 */
export type TopTab = { href: string; label: string; short?: string };

/** 전체 화면(더미 /demo 기준). 실제 화면은 백엔드가 준비된 것만 넘긴다 */
export const ALL_TABS: TopTab[] = [
  { href: "/report", label: "연간" },
  { href: "/month", label: "월간" },
  { href: "/ledger", label: "내역" },
  { href: "/categories", label: "항목 관리", short: "항목" },
  { href: "/import", label: "엑셀 가져오기", short: "가져오기" },
];

/**
 * 상단 화면 이동 탭. 좁은 화면에서는 짧은 이름을 쓰고, 그래도 넘치면 옆으로 밀 수 있다 —
 * 가려진 쪽 끝을 흐리게 덮어 더 있다는 걸 보여 주고, 현재 탭이 가려져 있으면 보이게 옮긴다.
 */
export function TopTabs({ base = "", tabs = ALL_TABS }: { base?: string; tabs?: TopTab[] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    // 탭 줄 넘침 여부를 화면 크기·스크롤에 맞춰 잰다 (브라우저 크기 구독)
    const el = ref.current;
    if (!el) return;
    el.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, pathname]);

  return (
    <div className="relative mt-3 sm:mt-[18px]">
      <nav
        ref={ref}
        onScroll={measure}
        className="flex overflow-x-auto overflow-y-hidden border-b-2 border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="주요 화면"
      >
        {tabs.map((tab) => {
          const href = `${base}${tab.href}`;
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className={tabTriggerClass} aria-current={current ? "page" : undefined}>
              {tab.short ? (
                <>
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="max-sm:hidden">{tab.label}</span>
                </>
              ) : (
                tab.label
              )}
            </Link>
          );
        })}
      </nav>
      {/* 넘친 쪽 끝 흐림(누르는 데 방해되지 않게 pointer-events 없음) */}
      <span
        aria-hidden
        className={cn("pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r from-background", !edge.left && "hidden")}
      />
      <span
        aria-hidden
        className={cn("pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background", !edge.right && "hidden")}
      />
    </div>
  );
}
