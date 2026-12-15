"use client";

import { useMemo, useState } from "react";
import type { RecurringStatus } from "@/api/types";
import { ALL, MemberSelect, MonthSelect } from "@/components/filters";
import { BudgetLeft, DiffAmount, KeptText, KpiRow, MemberBadge, Meter, monthPeriod, NatureChip, RateLine, SectionTitle } from "@/components/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { RECURRING_LABEL, WEEKDAYS } from "@/lib/labels";
import { m1, man, won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { UnmappedNotice, useLedgerScope } from "@/components/ledger-scope";
import { getMembers, getMonthlyReport, getPeriods } from "@/mocks/api";

const STATUS_STYLE: Record<RecurringStatus, string> = {
  paid: "bg-ink text-background border-ink",
  amount_diff: "border-signal text-signal",
  missed: "border-signal text-signal",
  pending: "border-line",
  skipped: "border-grey text-mut",
};

// SCR-20 월간 (04_화면설계서.md 3절)
export function MonthView() {
  const { scope } = useLedgerScope();
  const months = getPeriods(scope);
  const members = getMembers();
  const [picked, setMonth] = useState(months[0]);
  const month = months.includes(picked) ? picked : months[0];
  const [who, setWho] = useState(ALL);
  const report = useMemo(() => getMonthlyReport(scope, month, who === ALL ? null : who), [scope, month, who]);
  const memberName = (id: string) => members.find((m) => m.id === id)?.displayName ?? "";
  const { kpi } = report;
  const firstWeekday = new Date(`${month}-01T00:00:00`).getDay();

  return (
    <div className="band">
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5">
        <MonthSelect months={months} value={month} onChange={setMonth} />
        {scope === "group" && <MemberSelect members={members} value={who} onChange={setWho} />}
      </div>

      <UnmappedNotice />
      <KpiRow
        items={[
          { label: "수입", value: won(kpi.income) },
          { label: "저축성지출", value: won(kpi.saving) },
          { label: "고정지출", value: won(kpi.fixed) },
          { label: "변동지출", value: won(kpi.variable), tone: "red" },
          { label: kpi.balance < 0 ? "잔액 (적자)" : "잔액", value: kpi.balance < 0 ? `−${won(-kpi.balance)}` : won(kpi.balance), tone: kpi.balance < 0 ? "red" : undefined },
        ]}
      />
      <RateLine
        className="-mt-4 mb-6 pb-6"
        period={monthPeriod(month, report.calendar)}
        income={kpi.income}
        savingRate={kpi.savingRate}
        consumptionRate={kpi.consumptionRate}
      >
        <span>
          무지출 <b className="num">{kpi.noSpendDays}일</b>
        </span>
        <span>
          <KeptText kept={kpi.kept} /> / 목표 {man(kpi.goal)}{" "}
          <b className={kpi.goalMet ? "" : "text-signal"}>{kpi.goalMet ? "달성" : "미달"}</b>
        </span>
      </RateLine>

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
          <SectionTitle>소비성 지출 분석</SectionTitle>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>항목</TableHead>
                <TableHead className="text-right">지출</TableHead>
                {/* 좁은 화면에서는 예산 칸을 빼고 지출 아래 작은 글자로 보여 준다(표가 옆으로 넘치지 않게) */}
                <TableHead className="text-right max-sm:hidden">예산</TableHead>
                <TableHead className="text-right">남은 예산</TableHead>
                <TableHead className="text-right max-sm:hidden">전월 대비</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.budgets.map((b) => (
                <TableRow key={b.groupId}>
                  <TableCell>
                    {b.name}
                    <Meter ratio={b.budget ? b.spent / b.budget : b.spent ? 1 : 0} />
                    {b.prevSpent > 0 && (
                      <div className="mt-1 text-[11px] sm:hidden">
                        <DiffAmount diff={b.spent - b.prevSpent} />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="num text-right">
                    {won(b.spent)}
                    <div className="text-[11px] text-mut sm:hidden">/ {won(b.budget)}</div>
                  </TableCell>
                  <TableCell className="num text-right max-sm:hidden">
                    {won(b.budget)}
                    {b.budgetSource === "override" && <div className="text-[11px] text-mut">이 달만</div>}
                  </TableCell>
                  <TableCell className="text-right">
                    <BudgetLeft budget={b.budget} remaining={b.remaining} />
                  </TableCell>
                  <TableCell className="text-right max-sm:hidden">{b.prevSpent ? <DiffAmount diff={b.spent - b.prevSpent} /> : "–"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-2 text-[13px] text-mut">
            전월 대비: <b className="text-signal">▲</b> 더 씀 · <b className="text-blue">▼</b> 덜 씀 · 예산을 넘으면 <b className="text-signal">빨간 막대</b>와 초과 배지
          </p>
        </section>
      </div>

      <div className="mb-8 grid gap-8 md:grid-cols-2">
        <section>
          <SectionTitle note={scope === "group" ? "구성원이 그룹에 보이게 한 항목" : undefined}>고정지출 출금 확인</SectionTitle>
          <div className="mb-2 flex flex-wrap gap-x-4 text-sm">
            <span>
              예상 <b className="num">{won(report.recurring.summary.expected)}</b>
            </span>
            <span>
              출금 완료 <b className="num">{won(report.recurring.summary.paid)}</b>
            </span>
            <span>
              남은 예정 <b className="num">{won(report.recurring.summary.remaining)}</b>
            </span>
          </div>
          <ul>
            {report.recurring.items.map((r) => (
              <li
                key={r.itemId}
                className="grid grid-cols-[2.6em_minmax(0,1fr)_auto_auto] items-center gap-2.5 border-b border-grey py-2 text-sm"
              >
                <span className="num text-mut">{r.dayOfMonth}일</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {r.memberId && <MemberBadge name={memberName(r.memberId)} primary={r.mine} />}
                  {r.name}
                  <NatureChip nature={r.nature} />
                  {r.installment && (
                    <span className="text-xs text-mut">
                      {r.installment.last ? "마지막 회차" : `${r.installment.current}/${r.installment.total}회`}
                    </span>
                  )}
                </span>
                <span className="num text-right">
                  {won(r.actualAmount ?? r.expectedAmount)}
                  {r.status === "amount_diff" && r.actualAmount !== null && (
                    <div className="text-[11px] text-signal">
                      예상보다 {r.actualAmount > r.expectedAmount ? "▲" : "▼"} {won(Math.abs(r.actualAmount - r.expectedAmount))}원
                    </div>
                  )}
                </span>
                <span className={cn("border-2 px-1.5 py-0.5 text-xs font-bold whitespace-nowrap", STATUS_STYLE[r.status])}>
                  {RECURRING_LABEL[r.status]}
                </span>
              </li>
            ))}
          </ul>
          {report.recurring.unregistered.length > 0 && (
            <details className="mt-3 border-2 border-line px-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">
                정기 항목에 없는 내 고정·저축성 {report.recurring.unregistered.length}건
              </summary>
              <ul className="pb-2">
                {report.recurring.unregistered.map((u) => (
                  <li key={u.transactionId} className="flex items-center justify-between gap-2 py-1 text-sm">
                    <span>
                      <NatureChip nature={u.nature} /> {u.description}
                    </span>
                    <span className="num">{won(u.amount)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section>
          <SectionTitle>이달의 메모</SectionTitle>
          <Textarea
            key={month}
            defaultValue={report.memo}
            placeholder="이번 달을 돌아보며 한 줄. 예) 식비를 예산보다 많이 썼다. 다음 달에는 냉장고 파먹기!"
            className="min-h-[110px]"
          />
          <p className="mt-2 text-[13px] text-mut">더미 화면이라 저장되지 않아요.</p>
        </section>
      </div>
    </div>
  );
}
