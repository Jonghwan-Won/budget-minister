"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { LedgerItem, MonthList, ReportMonthly } from "@/api/types";
import { useCategories } from "@/components/CategorySelect";
import { MonthSelect, RecentMonthButton } from "@/components/filters";
import { ledgerRowCols, NatureChip } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast";
import { WEEKDAYS } from "@/lib/labels";
import { won } from "@/lib/money";
import { resolveMonth, setSelectedMonth, useSelectedMonth } from "@/lib/selected-month";
import { cn } from "@/lib/utils";
import { LedgerCalendar, scrollToDay } from "./LedgerCalendar";
import { TransactionDialog } from "./TransactionDialog";

// SCR-30 내역 — 실제 데이터(내 개인 가계부). 직접 입력·수정·삭제, 엑셀 가져오기 결과도 여기서 본다.
// 필터·모아보기·그룹 화면은 다음 단계(WBS 3.3·3.7-2)

export function LedgerView() {
  const groups = useCategories();
  const [months, setMonths] = useState<string[] | null>(null);
  // 보고 있는 달은 월간 탭과 같이 쓴다(lib/selected-month)
  const selected = useSelectedMonth();
  const month = months ? resolveMonth(months, selected) : "";
  // 받아 온 내역과 그 달 — 달이 바뀌면 새로 받을 때까지 불러오는 중으로 보인다
  const [loaded, setLoaded] = useState<{ month: string; data: MonthList; calendar: ReportMonthly["calendar"] } | null>(null);
  const data = loaded?.month === month ? loaded.data : null;
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const [editing, setEditing] = useState<LedgerItem | "new" | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  // 달력에서 ‹ ›로 고른 주(LedgerCalendar 설명 참고)
  const [calendarWeek, setCalendarWeek] = useState<{ month: string; week: number } | null>(null);

  /** 결제수단 자동완성 목록 — 저장하면 새로 쓴 결제수단이 생길 수 있어 다시 받는다 */
  const loadPaymentMethods = useCallback(async () => {
    try {
      setPaymentMethods(await api.get<string[]>("/transactions/payment-methods"));
    } catch {
      setPaymentMethods([]);
    }
  }, []);

  const loadMonths = useCallback(async (prefer?: string) => {
    try {
      const ms = await api.get<string[]>("/transactions/months");
      setMonths(ms);
      if (prefer && ms.includes(prefer)) setSelectedMonth(prefer);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "불러오지 못했어요.");
    }
  }, []);

  const loadMonth = useCallback(async (m: string) => {
    if (!m) return;
    try {
      // 달력 칸 금액은 월간 결산의 날짜별 합계를 그대로 쓴다
      const [list, report] = await Promise.all([
        api.get<MonthList>(`/transactions?month=${m}`),
        api.get<ReportMonthly>(`/reports/monthly?month=${m}`),
      ]);
      setLoaded({ month: m, data: list, calendar: report.calendar });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "불러오지 못했어요.");
    }
  }, []);

  useEffect(() => {
    // 처음 한 번 달 목록을 받아 온다 (외부 데이터 동기화)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMonths();
    loadPaymentMethods();
  }, [loadMonths, loadPaymentMethods]);

  useEffect(() => {
    // 고른 달이 바뀌면 그 달 내역을 받아 온다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMonth(month);
  }, [month, loadMonth]);

  useEffect(() => {
    // 월간 화면 상세에서 "내역에서 보기"로 왔으면(#d-YYYY-MM-DD) 그 날짜로 스크롤한다
    if (!data) return;
    const hash = window.location.hash;
    if (!hash.startsWith("#d-")) return;
    scrollToDay(hash.slice(3));
  }, [data]);

  const changeMonth = setSelectedMonth;

  async function onSaved(date: string, message: string) {
    setEditing(null);
    toast(message);
    const ym = date.slice(0, 7);
    await loadMonths(ym);
    await loadMonth(ym);
    loadPaymentMethods();
  }

  const dialog = editing !== null && (
    <TransactionDialog
      key={editing === "new" ? "new" : editing.id}
      item={editing}
      groups={groups}
      paymentMethods={paymentMethods}
      onClose={() => setEditing(null)}
      onSaved={onSaved}
    />
  );

  if (error) {
    return (
      <div className="band">
        <Notice tone="signal">{error}</Notice>
      </div>
    );
  }
  if (!months) {
    return (
      <div className="band">
        <LoadingState />
      </div>
    );
  }
  if (months.length === 0) {
    return (
      <div className="band">
        <EmptyState
          action={
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setEditing("new")}>+ 직접 입력</Button>
              <Button asChild variant="outline">
                <Link href="/import">엑셀 가져오기</Link>
              </Button>
            </div>
          }
        >
          아직 내역이 없어요. 오늘 쓴 돈을 직접 입력하거나, 뱅크샐러드에서 내보낸 엑셀을 가져올 수 있어요.
        </EmptyState>
        {dialog}
      </div>
    );
  }

  const days = groupByDay(data?.items ?? []);
  const showCalendar = !!data && !!loaded && days.length > 0;
  return (
    <div className="band">
      {/* 모바일에서도 한 줄: 달력·목록이 빨리 보이게 위 줄을 줄바꿈하지 않고, 입력 버튼은 짧은 이름으로 */}
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-5 sm:gap-3">
        <div className="flex min-w-0 gap-2 sm:gap-2.5">
          <MonthSelect months={months} value={month} onChange={changeMonth} />
          <RecentMonthButton months={months} value={month} onChange={changeMonth} />
        </div>
        <Button onClick={() => setEditing("new")} className="shrink-0">
          + <span className="max-sm:hidden">직접 </span>입력
        </Button>
      </div>
      {/* 위 요약(KpiSummary)은 월간과 겹쳐 잠시 숨기고 달력을 둔다(결정 2026-12-14). 다시 보이려면 아래 줄과 KpiSummary import, const s = data?.summary를 살린다
      {s && <KpiSummary k={s} incomeSources={s.incomeSources} />} */}
      {showCalendar && (
        <LedgerCalendar
          month={month}
          days={loaded.calendar}
          datesWithItems={new Set(days.map(([d]) => d))}
          // 달 목록은 최근 순: 앞이 다음 달, 뒤가 이전 달
          prevMonth={months[months.indexOf(month) + 1] ?? null}
          nextMonth={months.indexOf(month) > 0 ? months[months.indexOf(month) - 1] : null}
          onMonth={changeMonth}
          picked={calendarWeek}
          setPicked={setCalendarWeek}
        />
      )}
      {!data ? (
        <LoadingState />
      ) : days.length === 0 ? (
        <EmptyState>이 달에 해당하는 내역이 없어요.</EmptyState>
      ) : (
        days.map(([date, items]) => (
          <section key={date} id={`d-${date}`} className="mb-6">
            {/* 위 달력 아래 선과 겹쳐 이중선이 되지 않게 날짜 제목은 위 괘선 없이 */}
            <h3 className="section-title border-t-0 pt-0">{dayLabel(date)}</h3>
            {items.map((t) => (
              <Row key={t.id} t={t} onOpen={() => setEditing(t)} />
            ))}
          </section>
        ))
      )}
      {dialog}
    </div>
  );
}

function Row({ t, onOpen }: { t: LedgerItem; onOpen: () => void }) {
  const transfer = t.kind === "transfer";
  const sign = t.kind === "income" ? "+" : transfer ? "" : t.amount < 0 ? "+" : "−";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t.description || "내용 없음"} 고치기`}
      className={cn(
        // 칸 고정(kit ledgerRowCols): 구분 칩·금액 칸 폭을 고정해 행마다 칩이 같은 자리에 오게 한다(금액은 천만 원대까지 한 줄).
        // 좁은 화면에서는 내용 칸을 넓히려고 시각 칸을 뺀다. 그룹 화면을 만들면 ledgerRowCols(true)로 사람 칸을 더한다
        "grid min-h-11 w-full cursor-pointer items-center gap-2.5 border-b border-grey py-2 text-left hover:bg-soft focus-visible:outline-3 focus-visible:outline-ring",
        ledgerRowCols(),
        transfer && "text-mut",
      )}
    >
      <span className="num hidden text-[13px] text-mut sm:block">{t.time === "00:00:00" ? "" : t.time.slice(0, 5)}</span>
      <span className="min-w-0">
        <b className="block truncate font-medium" title={t.description}>{t.description || "(내용 없음)"}</b>
        <small className="block truncate text-xs text-mut" title={[t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason, t.paymentMethod].filter(Boolean).join(" · ")}>
          {t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason}
          {t.paymentMethod && ` · ${t.paymentMethod}`}
          {t.source === "manual" && " · 직접 입력"}
        </small>
      </span>
      <span className="flex justify-end">{t.nature && t.kind !== "income" && <NatureChip nature={t.nature} />}</span>
      <b className={cn("num text-right", t.kind === "expense" && t.nature === "variable" && "text-signal")}>
        {sign}
        {won(Math.abs(t.amount))}
      </b>
    </button>
  );
}

function groupByDay(items: LedgerItem[]): [string, LedgerItem[]][] {
  const map = new Map<string, LedgerItem[]>();
  for (const t of items) map.set(t.date, [...(map.get(t.date) ?? []), t]);
  return [...map.entries()];
}

function dayLabel(date: string) {
  const d = new Date(`${date}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}
