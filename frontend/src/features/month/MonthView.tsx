"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { LedgerItem, MonthList, ReportMonthly } from "@/api/types";
import { MonthSelect, RecentMonthButton } from "@/components/filters";
import { useCategories } from "@/components/CategorySelect";
import { CalendarLegend, DayAmounts, DiffAmount, KpiSummary, SectionTitle } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WEEKDAYS } from "@/lib/labels";
import { man, won } from "@/lib/money";
import { resolveMonth, setSelectedMonth, useSelectedMonth } from "@/lib/selected-month";
import { cn } from "@/lib/utils";
import { TransactionDialog } from "@/features/ledger/TransactionDialog";
import { detailSummary, MonthDetailDialog, type MonthDetailTarget } from "./MonthDetailDialog";

// SCR-20 월간 — 실제 데이터 (04_화면설계서.md 3절, 개인 가계부). 값은 모두 서버 계산, 여기서는 표시만.
// 예산·고정지출 출금 확인(정기 항목)·이달의 메모는 해당 기능을 만들 때 붙인다(지금은 /demo/month에서 미리 보기).
export function MonthView() {
  const [months, setMonths] = useState<string[] | null>(null);
  // 보고 있는 달은 내역 탭과 같이 쓴다(lib/selected-month)
  const selected = useSelectedMonth();
  const month = months ? resolveMonth(months, selected) || null : null;
  // 받아 온 결산과 그 달 — 달이 바뀌면 새로 받을 때까지 불러오는 중으로 보인다
  const [loaded, setLoaded] = useState<{ month: string; report: ReportMonthly } | null>(null);
  const report = loaded?.month === month ? loaded.report : null;
  const [error, setError] = useState<string | null>(null);
  // 상세 팝업: 누른 대상과 그 달 내역(처음 열 때 한 번 받아 둔다)
  const [detail, setDetail] = useState<MonthDetailTarget | null>(null);
  const [items, setItems] = useState<{ month: string; list: LedgerItem[] } | null>(null);
  const [itemsError, setItemsError] = useState<string | null>(null);
  // 상세 팝업에서 한 건 고치기(내역 화면과 같은 시트)
  const groups = useCategories();
  const [editing, setEditing] = useState<LedgerItem | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const toast = useToast();

  useEffect(() => {
    api
      .get<string[]>("/transactions/months")
      .then(setMonths)
      .catch((e: unknown) => {
        setMonths([]);
        setError(e instanceof ApiError ? e.message : "월 목록을 불러오지 못했어요.");
      });
  }, []);

  const loadReport = useCallback((m: string) => {
    api
      .get<ReportMonthly>(`/reports/monthly?month=${m}`)
      .then((r) => setLoaded({ month: m, report: r }))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "월간 결산을 불러오지 못했어요."));
  }, []);

  useEffect(() => {
    if (month) loadReport(month);
  }, [month, loadReport]);

  function loadItems(m: string) {
    setItemsError(null);
    api
      .get<MonthList>(`/transactions?month=${m}`)
      .then((d) => setItems({ month: m, list: d.items }))
      .catch((e: unknown) => setItemsError(e instanceof ApiError ? e.message : "내역을 불러오지 못했어요."));
  }

  function openDetail(target: MonthDetailTarget) {
    setDetail(target);
    if (!month || items?.month === month) return;
    loadItems(month);
  }

  function openEdit(t: LedgerItem) {
    setEditing(t);
    api
      .get<string[]>("/transactions/payment-methods")
      .then(setPaymentMethods)
      .catch(() => setPaymentMethods([]));
  }

  /** 고친 뒤: 결산과 그 달 내역을 새로 받아 팝업 합계·목록을 맞춘다(같은 내용 일괄 변경도 반영) */
  function onSaved(_date: string, message: string) {
    setEditing(null);
    toast(message);
    if (!month) return;
    loadReport(month);
    loadItems(month);
  }

  const changeMonth = setSelectedMonth;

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
  if (months.length === 0 || !month) {
    return (
      <div className="band">
        <EmptyState
          action={
            <Button asChild variant="outline">
              <Link href="/import">엑셀 가져오기</Link>
            </Button>
          }
        >
          아직 내역이 없어서 결산할 게 없어요.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="band">
      {/* 위 줄은 내역 화면과 같은 틀(높이·간격)로 — 탭을 오갈 때 요약 위치가 움직이지 않게 */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2.5">
          <MonthSelect months={months} value={month} onChange={changeMonth} />
          <RecentMonthButton months={months} value={month} onChange={changeMonth} />
        </div>
      </div>
      {!report ? <LoadingState /> : <MonthBody report={report} onOpen={openDetail} />}
      <MonthDetailDialog
        target={detail}
        // 팝업 위 합계는 결산 값 — 고친 뒤 새 결산으로 바뀌게 지금 결산에서 다시 찾는다
        summary={report && detail ? detailSummary(report, detail) : null}
        items={items?.month === month ? items.list : null}
        error={itemsError}
        onClose={() => setDetail(null)}
        onEdit={openEdit}
        onNavigate={report && detail?.type === "day" ? dayNav(report, detail.date, (date) => setDetail({ type: "day", date })) : undefined}
      >
        {editing && (
          <TransactionDialog
            key={editing.id}
            item={editing}
            groups={groups}
            paymentMethods={paymentMethods}
            onClose={() => setEditing(null)}
            onSaved={onSaved}
          />
        )}
      </MonthDetailDialog>
    </div>
  );
}

/** 하루 팝업의 이전·다음 날: 그 달 안에서, 아직 안 온 날은 빼고 */
function dayNav(report: ReportMonthly, date: string, go: (date: string) => void) {
  const i = report.calendar.findIndex((c) => c.date === date);
  const prev = i > 0 ? report.calendar[i - 1] : null;
  const next = i >= 0 && i < report.calendar.length - 1 ? report.calendar[i + 1] : null;
  return { prev: prev?.date ?? null, next: next && !next.future ? next.date : null, go };
}

function MonthBody({ report, onOpen }: { report: ReportMonthly; onOpen: (t: MonthDetailTarget) => void }) {
  const { totals: k, noSpendDays, goal, goalMet } = report.kpi;
  const firstWeekday = new Date(`${report.month}-01T00:00:00`).getDay();
  return (
    <>
      <KpiSummary k={k} incomeSources={report.incomeSources} goal={{ amount: goal, met: goalMet }} />
      <div className="-mt-2 mb-8 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-grey pt-2.5 text-sm">
        <span>
          저축비율 <b className="num">{Math.round(k.savingRate * 100)}%</b>
        </span>
        <span>
          소비비율 <b className="num">{Math.round(k.consumptionRate * 100)}%</b>
        </span>
        <span>
          무지출 <b className="num">{noSpendDays}일</b>
        </span>
        {k.settlement > 0 && <span className="text-mut">비율은 정산·분담 {man(k.settlement)} 제외 기준</span>}
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle>지출 달력</SectionTitle>
          <div className="grid grid-cols-7 gap-[3px]">
            {[...WEEKDAYS].map((w) => (
              <div key={w} className="text-center text-xs text-mut">
                {w}
              </div>
            ))}
            {Array.from({ length: firstWeekday }, (_, i) => (
              <div key={`e${i}`} />
            ))}
            {report.calendar.map((c) => (
              <button
                type="button"
                key={c.date}
                disabled={c.future}
                onClick={() => onOpen({ type: "day", date: c.date })}
                aria-label={`${Number(c.date.slice(5, 7))}월 ${Number(c.date.slice(8))}일 내역 보기`}
                className={cn(
                  "flex min-h-[62px] min-w-0 cursor-pointer flex-col p-1 text-left hover:outline-2 hover:-outline-offset-2 hover:outline-signal focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring disabled:cursor-default disabled:hover:outline-0",
                  c.noSpend ? "bg-background outline-2 -outline-offset-2 outline-ink" : "bg-soft",
                  c.future && "opacity-40",
                )}
              >
                <i className="num text-xs not-italic">{Number(c.date.slice(8))}</i>
                <DayAmounts income={c.income} expense={c.expense} variable={c.variable} noSpend={c.noSpend} />
              </button>
            ))}
          </div>
          <CalendarLegend />
        </section>

        <section>
          <SectionTitle>지출 분석</SectionTitle>
          {report.groups.length === 0 ? (
            <EmptyState>이 달과 전월에 지출이 없어요.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>항목</TableHead>
                  <TableHead className="text-right">지출</TableHead>
                  <TableHead className="text-right">전월</TableHead>
                  <TableHead className="text-right">전월 대비</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.groups.map((g) => (
                  <TableRow
                    key={g.name}
                    tabIndex={0}
                    onClick={() => onOpen({ type: "group", name: g.name })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpen({ type: "group", name: g.name });
                      }
                    }}
                    aria-label={`${g.name} 내역 보기`}
                    className="cursor-pointer hover:bg-soft focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
                  >
                    <TableCell className="underline decoration-grey underline-offset-4">{g.name}</TableCell>
                    <TableCell className="num text-right">{won(g.spent)}</TableCell>
                    <TableCell className="num text-right text-mut">{g.prevSpent ? won(g.prevSpent) : "–"}</TableCell>
                    <TableCell className="text-right">{g.prevSpent ? <DiffAmount diff={g.diff} /> : "–"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <ul className="mt-2 grid gap-0.5 text-[13px] text-mut">
            <li>
              전월 대비: <b className="text-signal">▲</b> 더 씀 · <b className="text-blue">▼</b> 덜 씀
            </li>
            <li>항목을 누르면 이 달 지출 내역을 볼 수 있어요.</li>
            <li>예산 비교·고정지출 출금 확인·이달의 메모는 해당 기능을 만들 때 붙여요.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
