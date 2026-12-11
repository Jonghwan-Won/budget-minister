"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { ReportMonthly } from "@/api/types";
import { MonthSelect } from "@/components/filters";
import { KpiRow, SectionTitle } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WEEKDAYS } from "@/lib/labels";
import { m1, man, won } from "@/lib/money";
import { cn } from "@/lib/utils";

// SCR-20 월간 — 실제 데이터 (04_화면설계서.md 3절, 개인 가계부). 값은 모두 서버 계산, 여기서는 표시만.
// 예산·고정지출 출금 확인(정기 항목)·이달의 메모는 해당 기능을 만들 때 붙인다(지금은 /demo/month에서 미리 보기).
export function MonthView() {
  const [months, setMonths] = useState<string[] | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [report, setReport] = useState<ReportMonthly | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<string[]>("/transactions/months")
      .then((ms) => {
        setMonths(ms);
        setMonth(ms[0] ?? null);
      })
      .catch((e: unknown) => {
        setMonths([]);
        setError(e instanceof ApiError ? e.message : "월 목록을 불러오지 못했어요.");
      });
  }, []);

  useEffect(() => {
    if (!month) return;
    api
      .get<ReportMonthly>(`/reports/monthly?month=${month}`)
      .then(setReport)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "월간 결산을 불러오지 못했어요."));
  }, [month]);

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
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5">
        <MonthSelect months={months} value={month} onChange={(m) => { setReport(null); setMonth(m); }} />
      </div>
      {!report ? <LoadingState /> : <MonthBody report={report} />}
    </div>
  );
}

function MonthBody({ report }: { report: ReportMonthly }) {
  const { totals: k, noSpendDays, goal, goalMet } = report.kpi;
  const firstWeekday = new Date(`${report.month}-01T00:00:00`).getDay();
  return (
    <>
      <KpiRow
        items={[
          { label: "수입", value: won(k.income) },
          { label: "저축성지출", value: won(k.saving) },
          { label: "고정지출", value: won(k.fixed) },
          { label: "변동지출", value: won(k.variable), tone: "red" },
          { label: "잔액", value: won(k.balance), tone: k.balance < 0 ? "red" : undefined },
        ]}
      />
      <div className="-mt-4 mb-6 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-grey pt-2.5 pb-6 text-sm">
        <span>
          저축비율 <b className="num">{Math.round(k.savingRate * 100)}%</b>
        </span>
        <span>
          소비비율 <b className="num">{Math.round(k.consumptionRate * 100)}%</b>
        </span>
        <span>
          무지출 <b className="num">{noSpendDays}일</b>
        </span>
        {k.settlement > 0 && (
          <span>
            실수입 <b className="num">{man(k.realIncome)}</b> · 실제 부담 소비 <b className="num">{man(k.realConsumption)}</b>{" "}
            <span className="text-mut">(정산·분담 {man(k.settlement)} 제외, 비율도 이 기준)</span>
          </span>
        )}
        <span>
          모은 돈 <b className="num">{man(k.kept)}</b> / 목표 {man(goal)}{" "}
          <b className={goalMet ? "" : "text-signal"}>{goalMet ? "달성" : "미달"}</b>
        </span>
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle>변동지출 달력</SectionTitle>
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
              <div
                key={c.date}
                className={cn(
                  "flex min-h-[54px] flex-col justify-between p-1",
                  c.noSpend ? "bg-background outline-2 -outline-offset-2 outline-ink" : "bg-soft",
                  c.future && "opacity-40",
                )}
              >
                <i className="num text-xs not-italic">{Number(c.date.slice(8))}</i>
                <small className={cn("num self-end text-[11px]", c.noSpend && "font-bold")}>
                  {c.variable > 0 ? `${m1(c.variable)}만` : c.noSpend ? "무지출" : ""}
                </small>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-mut">테두리 칸은 무지출 성공한 날, 흐린 칸은 아직 지나지 않았거나 내역을 가져오기 전인 날이에요.</p>
        </section>

        <section>
          <SectionTitle note="(고정 + 변동)">소비성 지출 분석</SectionTitle>
          {report.groups.length === 0 ? (
            <EmptyState>이 달과 전월에 소비성 지출이 없어요.</EmptyState>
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
                  <TableRow key={g.name}>
                    <TableCell>{g.name}</TableCell>
                    <TableCell className="num text-right">{won(g.spent)}</TableCell>
                    <TableCell className="num text-right text-mut">{g.prevSpent ? won(g.prevSpent) : "–"}</TableCell>
                    <TableCell className={cn("num text-right", g.prevSpent && g.spent > g.prevSpent && "text-signal")}>
                      {g.prevSpent ? `${g.spent >= g.prevSpent ? "▲" : "▼"} ${won(Math.abs(g.spent - g.prevSpent))}` : "–"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="mt-2 text-[13px] text-mut">예산 비교·고정지출 출금 확인·이달의 메모는 해당 기능을 만들 때 붙여요.</p>
        </section>
      </div>
    </>
  );
}
