"use client";

import { useMemo } from "react";
import { BarList, KpiRow, RateLine, SectionTitle, yearHeadline, yearPeriod } from "@/components/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { m1, man, signedMan } from "@/lib/money";
import { ChartLegend as Legend, MonthChart } from "@/components/month-chart";
import { cn } from "@/lib/utils";
import { UnmappedNotice, useLedgerScope } from "@/components/ledger-scope";
import { getMembers, getYearlyReport } from "@/mocks/api";

// SCR-10 연간 (04_화면설계서.md 2절)
export function ReportView() {
  const { scope } = useLedgerScope();
  const report = useMemo(() => getYearlyReport(scope, 2026), [scope]);
  const members = getMembers();
  const t = report.totals;
  const cols = report.months.filter((m) => m.hasData).map((m) => m.month);

  return (
    <div className="band">
      <UnmappedNotice />
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5 text-[13px] text-mut">
        <span className="border-2 border-line px-3 py-2.5 text-base font-bold text-ink">2026년</span>
        <span>
          월 목표 저축액 <b className="num text-ink">{man(report.goal)}</b>
        </span>
      </div>
      <h2 className="mb-[18px] max-w-[28em] text-[clamp(24px,3.6vw,36px)] leading-tight font-black text-balance">
        {yearHeadline(report.headline.avgConsumption, report.headline.avgKept)}
      </h2>
      <KpiRow
        items={[
          { label: "수입", value: man(t.income) },
          { label: "저축성지출", value: man(t.saving) },
          { label: "소비성지출", value: man(t.fixed + t.variable), tone: "red" },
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
      />

      <div className="mt-5 mb-1.5 flex flex-wrap gap-4 text-[13px] text-mut">
        <Legend color="var(--grey)" label="수입" />
        <Legend color="var(--ink)" label="저축성지출" />
        <Legend color="var(--fix)" label="고정지출" />
        <Legend color="var(--red)" label="변동지출" />
        <span>— 목표 저축선은 추후</span>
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
              <TableRow key={r.label} className={cn(r.level === "head" && "bg-soft font-bold")}>
                <TableCell className={cn("sticky left-0", r.level === "head" ? "bg-soft" : "bg-background")}>{r.label}</TableCell>
                {cols.map((c) => (
                  <TableCell key={c} className="num text-right">
                    {m1(r.values[c] ?? 0)}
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
          <BarList rows={report.topSubcategories} format={man} />
        </section>
        <section>
          <SectionTitle>이대로 모으면</SectionTitle>
          <div className="bg-ink p-5 text-background">
            <div className="text-sm opacity-75">
              {report.projection.monthsLeft > 0
                ? `남은 ${report.projection.monthsLeft}개월도 지금처럼 모으면 연말까지 모은 돈`
                : `${report.year}년 모은 돈`}
            </div>
            <div className="num text-[clamp(28px,4vw,44px)] leading-tight font-extrabold">{report.projection.yearEnd < 0 ? signedMan(report.projection.yearEnd) : man(report.projection.yearEnd)}</div>
            <ul className="mt-3.5">
              {[
                ["지금부터 1년 뒤 추가로", report.projection.plus1y],
                ["지금부터 3년 뒤 추가로", report.projection.plus3y],
                ["지금부터 5년 뒤 추가로", report.projection.plus5y],
                [`월 목표(${man(report.goal)})로 모으면 1년에`, report.projection.goal1y],
              ].map(([label, v]) => (
                <li key={label as string} className="flex justify-between gap-2.5 border-t border-background/30 py-1.5">
                  <span>{label}</span>
                  <span className="num">{signedMan(v as number)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2.5 text-[13px] opacity-75">월 평균 {report.headline.avgKept < 0 ? `적자 ${man(-report.headline.avgKept)}` : `모은 돈 ${man(report.headline.avgKept)}`} 기준 (급여 들어온 달만 평균)</div>
          </div>
        </section>
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle>결제수단별 지출</SectionTitle>
          <BarList rows={report.byPaymentMethod} color="var(--ink)" format={man} />
        </section>
        {scope === "group" && (
          <section>
            <SectionTitle note="(그룹에 반영한 내역)">누가 썼나 (소비성)</SectionTitle>
            <BarList
              rows={report.byMember.map((m) => ({ label: members.find((x) => x.id === m.memberId)?.displayName ?? "", amount: m.amount }))}
              color="var(--ink)"
              format={man}
            />
          </section>
        )}
      </div>
      <p className="text-[13px] text-mut">
        모은 돈 = 저축성지출 + 잔액(수입 − 모든 지출). 이체(카드대금, 계좌 간 이동, 구성원 간 이체)는 어디에도 넣지 않아요. 예상 금액에 이자는 넣지
        않았습니다.
      </p>
    </div>
  );
}

