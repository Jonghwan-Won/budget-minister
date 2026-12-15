"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { ReportYearly } from "@/api/types";
import { BarList, KpiRow, RateLine, SectionTitle, yearHeadline, yearPeriod } from "@/components/kit";
import { ChartLegend, MonthChart } from "@/components/month-chart";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { m1, man, signedMan } from "@/lib/money";
import { cn } from "@/lib/utils";

// SCR-10 연간 — 실제 데이터 (04_화면설계서.md 2절, 개인 가계부). 값은 모두 서버 계산, 여기서는 표시만.
export function ReportView() {
  const [years, setYears] = useState<number[] | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [report, setReport] = useState<ReportYearly | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<string[]>("/transactions/months")
      .then((months) => {
        const ys = [...new Set(months.map((m) => Number(m.slice(0, 4))))].sort((a, b) => b - a);
        setYears(ys);
        setYear(ys[0] ?? null);
      })
      .catch((e: unknown) => {
        setYears([]);
        setError(e instanceof ApiError ? e.message : "연도 목록을 불러오지 못했어요.");
      });
  }, []);

  useEffect(() => {
    if (year === null) return;
    api
      .get<ReportYearly>(`/reports/yearly?year=${year}`)
      .then(setReport)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "연간 결산을 불러오지 못했어요."));
  }, [year]);

  if (error) {
    return (
      <div className="band">
        <Notice tone="signal">{error}</Notice>
      </div>
    );
  }
  if (!years) {
    return (
      <div className="band">
        <LoadingState />
      </div>
    );
  }
  if (years.length === 0) {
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
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5 text-[13px] text-mut">
        <Select value={String(year)} onValueChange={(v) => { setReport(null); setYear(Number(v)); }}>
          <SelectTrigger aria-label="연도 선택">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}년
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {report && (
          <span>
            월 목표 저축액 <b className="num text-ink">{man(report.goal)}</b>
          </span>
        )}
      </div>
      {!report ? <LoadingState /> : <YearBody report={report} />}
    </div>
  );
}

function YearBody({ report }: { report: ReportYearly }) {
  const t = report.totals;
  const cols = report.months.filter((m) => m.hasData).map((m) => m.month);
  return (
    <>
      <h2 className="mb-[18px] max-w-[28em] text-[clamp(24px,3.6vw,36px)] leading-tight font-black text-balance">
        {/* 연도는 위 선택 상자에 있어 문장에서는 뺀다 */}
        {yearHeadline(report.headline.avgConsumption, report.headline.avgKept)}
      </h2>
      <KpiRow
        items={[
          { label: "수입", value: man(t.income) },
          { label: "저축성지출", value: man(t.saving) },
          { label: "소비성지출", value: man(t.consumption), tone: "red" },
          { label: t.balance < 0 ? "잔액 (적자)" : "잔액", value: t.balance < 0 ? signedMan(t.balance) : man(t.balance), tone: t.balance < 0 ? "red" : undefined },
          { label: "목표 달성", value: `${report.goalHit.hit}/${report.goalHit.of}개월` },
        ]}
      />
      <RateLine
        className="-mt-4 mb-6"
        period={yearPeriod(report.months)}
        income={t.income}
        savingRate={t.savingRate}
        consumptionRate={t.consumptionRate}
        digits={1}
        note={t.settlement > 0 ? "비율은 실수입 기준" : undefined}
      >
        {/* 정산·분담을 받은 해에만: 실수입·실제 부담 소비를 함께 보여 준다(서버 계산) */}
        {t.settlement > 0 && (
          <span className="w-full text-[13px] text-mut">
            실수입 <b className="num text-ink">{man(t.realIncome)}</b> (정산·분담 {man(t.settlement)} 제외) · 실제 부담 소비{" "}
            <b className="num text-ink">{man(t.realConsumption)}</b>
          </span>
        )}
      </RateLine>

      <div className="mt-5 mb-1.5 flex flex-wrap gap-4 text-[13px] text-mut">
        <ChartLegend color="var(--grey)" label="수입" />
        <ChartLegend color="var(--ink)" label="저축성지출" />
        <ChartLegend color="var(--fix)" label="고정지출" />
        <ChartLegend color="var(--red)" label="변동지출" />
      </div>
      <MonthChart months={report.months} />

      <SectionTitle note="(만원)">결산표</SectionTitle>
      <div className="mb-8 overflow-x-auto">
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background">항목</TableHead>
              {cols.map((c) => (
                <TableHead key={c} className="text-right">
                  {c}월
                </TableHead>
              ))}
              <TableHead className="text-right">계</TableHead>
              <TableHead className="text-right">평균</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.table.map((r) => (
              <TableRow key={`${r.level}-${r.label}`} className={cn(r.level === "head" && "bg-soft font-bold", r.level === "sub" && "text-mut")}>
                <TableCell className={cn("sticky left-0", r.level === "head" ? "bg-soft" : "bg-background", r.level === "sub" && "pl-6")}>
                  {r.label}
                </TableCell>
                {cols.map((c) => (
                  <TableCell key={c} className="num text-right">
                    {m1(r.values[String(c)] ?? 0)}
                  </TableCell>
                ))}
                <TableCell className="num text-right">{m1(r.total)}</TableCell>
                <TableCell className="num text-right">{m1(r.avg)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle>세부 항목 TOP 10</SectionTitle>
          {report.topSubcategories.length ? <BarList rows={report.topSubcategories} format={man} /> : <EmptyState>소비성 지출이 없어요.</EmptyState>}
        </section>
        <section>
          <SectionTitle>이대로 모으면</SectionTitle>
          <div className="bg-ink p-5 text-background">
            <div className="text-sm opacity-75">
              {report.projection.monthsLeft > 0
                ? `남은 ${report.projection.monthsLeft}개월도 지금처럼 이어지면 연말까지 ${report.projection.yearEnd < 0 ? "적자" : "모은 돈"}`
                : `${report.year}년 ${report.projection.yearEnd < 0 ? "적자" : "모은 돈"}`}
            </div>
            <div className="num text-[clamp(28px,4vw,44px)] leading-tight font-extrabold">
              {report.projection.yearEnd < 0 ? signedMan(report.projection.yearEnd) : man(report.projection.yearEnd)}
            </div>
            <ul className="mt-3.5">
              {(
                [
                  ["지금부터 1년 뒤 추가로", report.projection.plus1y],
                  ["지금부터 3년 뒤 추가로", report.projection.plus3y],
                  ["지금부터 5년 뒤 추가로", report.projection.plus5y],
                  [`월 목표(${man(report.goal)})로 모으면 1년에`, report.projection.goal1y],
                ] as const
              ).map(([label, v]) => (
                <li key={label} className="flex justify-between gap-2.5 border-t border-background/30 py-1.5">
                  <span>{label}</span>
                  <span className="num">{signedMan(v)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2.5 text-[13px] opacity-75">
              월 평균 {report.headline.avgKept < 0 ? `적자 ${man(-report.headline.avgKept)}` : `모은 돈 ${man(report.headline.avgKept)}`} 기준 (수입 있는 달만 평균)
            </div>
          </div>
        </section>
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle note="(정산 = 남이 내 지출을 나눠 낸 돈)">수입 구성</SectionTitle>
          {report.incomeSources.length ? (
            <BarList
              rows={report.incomeSources.map((s) => ({ label: s.settlement ? `${s.label} (정산)` : s.label, amount: s.amount }))}
              color="var(--grey)"
              format={man}
            />
          ) : (
            <EmptyState>수입이 없어요.</EmptyState>
          )}
        </section>
        <section>
          <SectionTitle>결제수단별 지출</SectionTitle>
          {report.byPaymentMethod.length ? (
            <BarList rows={report.byPaymentMethod} color="var(--ink)" format={man} />
          ) : (
            <EmptyState>소비성 지출이 없어요.</EmptyState>
          )}
        </section>
      </div>
      <p className="text-[13px] text-mut">
        모은 돈 = 저축성지출 + 잔액(수입 − 모든 지출). 이체(카드대금, 내 계좌 간 이체)는 어디에도 넣지 않아요. 예상 금액에 이자는 넣지 않았습니다.
      </p>
    </>
  );
}
