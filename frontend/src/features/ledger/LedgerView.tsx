"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { LedgerItem, MonthList } from "@/api/types";
import { MonthSelect } from "@/components/filters";
import { KpiRow, NatureChip } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { WEEKDAYS } from "@/lib/labels";
import { man, won } from "@/lib/money";
import { cn } from "@/lib/utils";

// SCR-30 내역 — 실제 데이터(내 개인 가계부). 필터·직접 입력·수정은 다음 단계(WBS 3.3)
export function LedgerView() {
  const [months, setMonths] = useState<string[] | null>(null);
  const [month, setMonth] = useState<string>("");
  const [data, setData] = useState<MonthList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<string[]>("/transactions/months")
      .then((ms) => {
        setMonths(ms);
        if (ms.length) setMonth(ms[0]);
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "불러오지 못했어요."));
  }, []);

  useEffect(() => {
    if (!month) return;
    let alive = true;
    api
      .get<MonthList>(`/transactions?month=${month}`)
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(e instanceof ApiError ? e.message : "불러오지 못했어요."));
    return () => {
      alive = false;
    };
  }, [month]);

  if (error) {
    return (
      <div className="band">
        <Notice tone="signal">{error}</Notice>
      </div>
    );
  }
  if (!months) return <div className="band"><LoadingState /></div>;
  if (months.length === 0) {
    return (
      <div className="band">
        <EmptyState
          action={
            <Button asChild>
              <Link href="/import">엑셀 가져오기</Link>
            </Button>
          }
        >
          아직 내역이 없어요. 뱅크샐러드에서 내보낸 엑셀을 가져와 보세요.
        </EmptyState>
      </div>
    );
  }

  const s = data?.summary;
  const days = groupByDay(data?.items ?? []);
  return (
    <div className="band">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <MonthSelect months={months} value={month} onChange={(m) => { setData(null); setMonth(m); }} />
      </div>
      {s && (
        <KpiRow
          cols={5}
          items={[
            { label: "수입", value: man(s.income) },
            { label: "고정지출", value: man(s.fixed) },
            { label: "변동지출", value: man(s.variable), tone: "red" },
            { label: "저축성지출", value: man(s.saving) },
            { label: "모은 돈", value: man(s.income - s.fixed - s.variable) },
          ]}
        />
      )}
      {!data ? (
        <LoadingState />
      ) : days.length === 0 ? (
        <EmptyState>이 달에 해당하는 내역이 없어요.</EmptyState>
      ) : (
        days.map(([date, items]) => (
          <section key={date} className="mb-6">
            <h3 className="section-title">{dayLabel(date)}</h3>
            {items.map((t) => (
              <Row key={t.id} t={t} />
            ))}
          </section>
        ))
      )}
    </div>
  );
}

function Row({ t }: { t: LedgerItem }) {
  const transfer = t.kind === "transfer";
  const sign = t.kind === "income" ? "+" : transfer ? "" : t.amount < 0 ? "+" : "−";
  return (
    <div className={cn("grid grid-cols-[3.6em_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-grey py-2", transfer && "text-mut")}>
      <span className="num text-[13px] text-mut">{t.time.slice(0, 5)}</span>
      <span>
        <b className="block truncate font-medium">{t.description || "(내용 없음)"}</b>
        <small className="text-xs text-mut">
          {t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason}
          {t.paymentMethod && ` · ${t.paymentMethod}`}
        </small>
      </span>
      <span className="flex items-center gap-2 text-right">
        {t.nature && t.kind !== "income" && <NatureChip nature={t.nature} />}
        <b className={cn("num", t.kind === "income" && "text-ink", t.kind === "expense" && t.nature === "variable" && "text-signal")}>
          {sign}
          {won(Math.abs(t.amount))}
        </b>
      </span>
    </div>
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
