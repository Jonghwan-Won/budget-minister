"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { LedgerItem, ReportMonthly } from "@/api/types";
import { DiffAmount, NatureChip } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { WEEKDAYS } from "@/lib/labels";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";

/** 월간 화면에서 누른 것: 달력의 하루 또는 지출 분석의 대분류 한 줄 */
export type MonthDetailTarget = { type: "day"; date: string } | { type: "group"; name: string };

/** 팝업 위 합계 — 결산 응답 값 그대로 */
export type MonthDetailSummary =
  | { type: "day"; income: number; expense: number }
  | { type: "group"; spent: number; prevSpent: number; diff: number };

/** 지금 결산에서 누른 대상의 합계를 찾는다(고친 뒤 새 결산이 오면 같이 바뀐다). 없으면 0 */
export function detailSummary(report: ReportMonthly, target: MonthDetailTarget): MonthDetailSummary {
  if (target.type === "day") {
    const c = report.calendar.find((d) => d.date === target.date);
    return { type: "day", income: c?.income ?? 0, expense: c?.expense ?? 0 };
  }
  const g = report.groups.find((x) => x.name === target.name);
  return { type: "group", spent: g?.spent ?? 0, prevSpent: g?.prevSpent ?? 0, diff: g?.diff ?? 0 };
}

// 월간 화면 상세 팝업 — 그 달 내역(GET /transactions?month=)에서 누른 날·대분류에 해당하는 건만 골라 보여 준다.
// 합계는 월간 결산 응답 값을 그대로 쓰고 여기서 다시 계산하지 않는다. 줄을 누르면 고치기 시트(children으로 받음)를 띄운다.
// 위(제목·합계)와 아래(버튼)는 고정, 목록만 스크롤된다.
export function MonthDetailDialog({
  target,
  summary,
  items,
  error,
  onClose,
  onEdit,
  onNavigate,
  children,
}: {
  target: MonthDetailTarget | null;
  /** 하루 팝업의 ‹ › — 그 달 안에서 이전·다음 날로(없으면 null) */
  onNavigate?: { prev: string | null; next: string | null; go: (date: string) => void };
  summary: MonthDetailSummary | null;
  /** 그 달 내역. null = 불러오는 중 */
  items: LedgerItem[] | null;
  error: string | null;
  onClose: () => void;
  onEdit: (t: LedgerItem) => void;
  /** 이 팝업 위에 겹쳐 띄울 고치기 시트 — 팝업 안에 두어야 바깥 클릭으로 같이 닫히지 않는다 */
  children?: React.ReactNode;
}) {
  if (!target) return null;
  const rows = items ? items.filter((t) => matches(t, target)) : null;
  const nav = target.type === "day" ? onNavigate : undefined;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        // 높이를 건수와 상관없이 고정 — ‹ ›로 날을 넘겨도 팝업 위치·크기가 그대로(화면 높이의 80%, 최대 640px)
        className="h-[min(80dvh,640px)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-xl"
        showCloseButton={!nav}
        // 하루 팝업은 ← → 키로도 날짜를 넘긴다(입력 칸이 없는 읽기 전용 팝업)
        onKeyDown={(e) => {
          if (!nav) return;
          if (e.key === "ArrowLeft" && nav.prev) nav.go(nav.prev);
          if (e.key === "ArrowRight" && nav.next) nav.go(nav.next);
        }}
      >
        <DialogHeader>
          {/* 하루 팝업: ‹ 날짜·건수 › — 버튼은 양 끝, 날짜는 가운데. 닫기는 아래 버튼으로(오른쪽 위 ×는 숨김) */}
          <div className={cn(nav ? "-mx-3 grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center" : "px-10")}>
            {nav && (
              <Button variant="ghost" size="icon" disabled={!nav.prev} onClick={() => nav.prev && nav.go(nav.prev)} aria-label="이전 날">
                <ChevronLeftIcon />
              </Button>
            )}
            <DialogTitle className="text-center">
              {target.type === "day" ? dayLabel(target.date) : target.name}
              {rows && <span className="ml-2 text-sm font-normal text-mut">{rows.length}건</span>}
            </DialogTitle>
            {nav && (
              <Button variant="ghost" size="icon" disabled={!nav.next} onClick={() => nav.next && nav.go(nav.next)} aria-label="다음 날">
                <ChevronRightIcon />
              </Button>
            )}
          </div>
          <DialogDescription asChild>
            <div className="text-center text-sm text-ink">
              {summary?.type === "day" && (
                <>
                  입금{" "}
                  <b className="num text-blue">
                    {summary.income > 0 ? "+" : ""}
                    {won(summary.income)}
                  </b>
                  <span className="text-mut"> · </span>
                  지출{" "}
                  <b className="num text-signal">
                    {summary.expense > 0 ? "−" : ""}
                    {won(Math.abs(summary.expense))}
                  </b>
                </>
              )}
              {summary?.type === "group" && (
                <>
                  지출 <b className="num">{won(summary.spent)}</b>
                  {/* 전월 금액은 지출 분석 표에 있어 팝업에서는 차이만 */}
                  {summary.prevSpent > 0 && (
                    <span className="text-mut">
                      {" "}
                      · 전월보다 <DiffAmount diff={summary.diff} words />
                    </span>
                  )}
                </>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>

        {/* 목록이 짧거나 비어도 칸은 남은 높이를 다 차지한다. 빈 안내·불러오는 중은 세로 가운데 */}
        <div className={cn("-mx-6 overflow-y-auto px-6", (!rows || rows.length === 0 || error) && "grid content-center")}>
          {error ? (
            <Notice tone="signal">{error}</Notice>
          ) : !rows ? (
            <LoadingState className="text-center" />
          ) : rows.length === 0 ? (
            <EmptyState className="justify-items-center text-center">{target.type === "day" ? "이 날 내역이 없어요." : "이 달에 이 항목 지출이 없어요."}</EmptyState>
          ) : (
            rows.map((t) => <Row key={t.id} t={t} showDate={target.type === "group"} onOpen={() => onEdit(t)} />)
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
          {target.type === "day" && (
            <Button asChild>
              <Link href={`/ledger#d-${target.date}`}>내역에서 보기</Link>
            </Button>
          )}
        </DialogFooter>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function matches(t: LedgerItem, target: MonthDetailTarget): boolean {
  if (target.type === "day") return t.date === target.date;
  // 월간 결산의 대분류 지출과 같은 기준: 지출 중 그 대분류에 속한 것
  return t.kind === "expense" && t.category?.groupName === target.name;
}

function Row({ t, showDate, onOpen }: { t: LedgerItem; showDate: boolean; onOpen: () => void }) {
  const transfer = t.kind === "transfer";
  const sign = t.kind === "income" ? "+" : transfer ? "" : t.amount < 0 ? "+" : "−";
  const d = new Date(`${t.date}T00:00:00`);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t.description || "내용 없음"} 고치기`}
      className={cn(
        "grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_3.6em_7.2em] items-center gap-2.5 border-b border-grey py-2 text-left hover:bg-soft focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring",
        transfer && "text-mut",
      )}
    >
      <span className="min-w-0">
        <b className="block truncate font-medium" title={t.description}>{t.description || "(내용 없음)"}</b>
        <small className="block truncate text-xs text-mut" title={[t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason, t.paymentMethod].filter(Boolean).join(" · ")}>
          {showDate && `${d.getMonth() + 1}/${d.getDate()} · `}
          {t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason}
          {t.paymentMethod && ` · ${t.paymentMethod}`}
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

function dayLabel(date: string) {
  const d = new Date(`${date}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}
