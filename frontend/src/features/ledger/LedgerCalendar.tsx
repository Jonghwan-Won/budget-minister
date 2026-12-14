"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReportMonthly } from "@/api/types";
import { DayAmounts } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { WEEKDAYS } from "@/lib/labels";
import { cn } from "@/lib/utils";

type Day = ReportMonthly["calendar"][number];

const CALENDAR_ID = "ledger-calendar";
/** 이만큼 넘게 옆으로 밀면 주를 넘긴다(px) */
const SWIPE = 40;

/**
 * 그 날짜 묶음(#d-YYYY-MM-DD)으로 스크롤한다. 위에 붙은 달력 높이만큼 비켜서 멈춘다.
 * 월간 상세의 "내역에서 보기"(주소 #d-…)로 들어왔을 때도 같은 함수를 쓴다.
 */
export function scrollToDay(date: string) {
  const section = document.getElementById(`d-${date}`);
  if (!section) return;
  const cal = document.getElementById(CALENDAR_ID);
  const offset = (cal?.getBoundingClientRect().height ?? 0) + 8;
  window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - offset });
}

// 내역 화면 위 주간 달력 (토스 내역처럼). 지금 보고 있는 날이 든 한 주를 보여 주고, 스크롤하면 목록을 따라 주가 바뀐다.
// ‹ › 버튼이나 옆으로 밀어서 주를 넘기고, 달 끝에서 넘기면 이전·다음 달로 간다. 날짜를 누르면 그 날로 이동.
// 칸의 금액은 월간 결산(calendar) 값 그대로. 내역이 없는 날은 누를 수 없다.
export function LedgerCalendar({
  month,
  days,
  datesWithItems,
  prevMonth,
  nextMonth,
  onMonth,
  picked,
  setPicked,
}: {
  month: string;
  days: Day[];
  datesWithItems: Set<string>;
  /** 내역이 있는 이전·다음 달(없으면 null) */
  prevMonth: string | null;
  nextMonth: string | null;
  onMonth: (month: string) => void;
  /**
   * 버튼·스와이프로 고른 주. 목록을 직접 움직이면 풀려서 다시 목록을 따라간다. week −1 = 그 달 마지막 주.
   * 달을 넘길 때 새 달 목록을 받는 동안 달력이 잠깐 빠지므로 부모(LedgerView)가 들고 있는다
   */
  picked: { month: string; week: number } | null;
  setPicked: (p: { month: string; week: number } | null) => void;
}) {
  // 목록 맨 위에 보이는 날짜(스크롤 따라 바뀜)
  const [current, setCurrent] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const track = useCallback(() => {
    const bottom = (ref.current?.getBoundingClientRect().bottom ?? 0) + 12;
    const sections = document.querySelectorAll<HTMLElement>('section[id^="d-"]');
    let found: string | null = null;
    for (const s of sections) {
      if (s.getBoundingClientRect().bottom > bottom) {
        found = s.id.slice(2);
        break;
      }
    }
    setCurrent(found);
  }, []);

  useEffect(() => {
    // 목록 스크롤 위치와 달력 주를 맞춘다 (브라우저 스크롤 구독)
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(track);
    };
    // 고른 주는 사람이 직접 목록을 움직일 때만 푼다(달이 바뀌며 목록 길이가 변해 생기는 스크롤에는 풀지 않게)
    const release = (e: Event) => {
      if (e.target instanceof Node && ref.current?.contains(e.target)) return;
      setPicked(null);
    };
    track();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    window.addEventListener("keydown", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
      window.removeEventListener("keydown", release);
    };
  }, [track, days, setPicked]);

  const firstWeekday = new Date(`${month}-01T00:00:00`).getDay();
  const cells: (Day | null)[] = [...Array.from({ length: firstWeekday }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (Day | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const focus = current ?? days.findLast((d) => datesWithItems.has(d.date))?.date ?? days[0]?.date;
  const focusWeek = Math.max(0, weeks.findIndex((w) => w.some((d) => d?.date === focus)));
  const week =
    picked?.month === month ? (picked.week < 0 ? weeks.length - 1 : Math.min(picked.week, weeks.length - 1)) : focusWeek;

  const canPrev = week > 0 || prevMonth !== null;
  const canNext = week < weeks.length - 1 || nextMonth !== null;

  function move(step: -1 | 1) {
    const to = week + step;
    if (to >= 0 && to < weeks.length) {
      setPicked({ month, week: to });
    } else if (step < 0 && prevMonth) {
      setPicked({ month: prevMonth, week: -1 });
      onMonth(prevMonth);
    } else if (step > 0 && nextMonth) {
      setPicked({ month: nextMonth, week: 0 });
      onMonth(nextMonth);
    }
  }

  function pick(date: string) {
    setPicked(null);
    scrollToDay(date);
    setCurrent(date);
  }

  return (
    <div id={CALENDAR_ID} ref={ref} className="sticky top-0 z-20 mb-4 border-b-2 border-line bg-background pt-2 pb-2">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => move(-1)} disabled={!canPrev} aria-label="이전 주">
          <ChevronLeftIcon />
        </Button>
        <span className="text-center text-sm font-bold" aria-live="polite">
          {Number(month.slice(5))}월 {week + 1}째 주
        </span>
        <Button variant="ghost" size="icon" onClick={() => move(1)} disabled={!canNext} aria-label="다음 주">
          <ChevronRightIcon />
        </Button>
      </div>
      <div
        className="grid touch-pan-y grid-cols-7 gap-[3px]"
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > SWIPE) move(dx > 0 ? -1 : 1);
        }}
      >
        {[...WEEKDAYS].map((w) => (
          <div key={w} className="text-center text-xs text-mut">
            {w}
          </div>
        ))}
        {(weeks[week] ?? []).map((c, i) =>
          c ? (
            <button
              type="button"
              key={c.date}
              disabled={!datesWithItems.has(c.date)}
              onClick={() => pick(c.date)}
              aria-label={`${Number(c.date.slice(5, 7))}월 ${Number(c.date.slice(8))}일로 이동`}
              aria-current={c.date === focus ? "date" : undefined}
              className={cn(
                // 넓은 화면에선 칸이 납작해 보이지 않게 조금 더 높게
                "flex min-h-[52px] min-w-0 cursor-pointer flex-col p-1 text-left hover:outline-2 hover:-outline-offset-2 hover:outline-signal focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring disabled:cursor-default disabled:hover:outline-0 md:min-h-[64px] lg:min-h-[72px]",
                c.noSpend ? "bg-background outline-2 -outline-offset-2 outline-ink" : "bg-soft",
                (c.future || !datesWithItems.has(c.date)) && "opacity-40",
              )}
            >
              <i className={cn("num self-start px-0.5 text-xs not-italic", c.date === focus && "bg-ink text-background")}>
                {Number(c.date.slice(8))}
              </i>
              <DayAmounts income={c.income} expense={c.expense} variable={c.variable} noSpend={c.noSpend} />
            </button>
          ) : (
            <div key={`e${i}`} />
          ),
        )}
      </div>
    </div>
  );
}
