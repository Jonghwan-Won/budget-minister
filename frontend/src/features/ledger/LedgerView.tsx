"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { LedgerItem, MonthList } from "@/api/types";
import { useCategories } from "@/components/CategorySelect";
import { MonthSelect } from "@/components/filters";
import { KpiRow, NatureChip } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { WEEKDAYS } from "@/lib/labels";
import { man, won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { TransactionDialog } from "./TransactionDialog";

// SCR-30 내역 — 실제 데이터(내 개인 가계부). 직접 입력·수정·삭제, 엑셀 가져오기 결과도 여기서 본다.
// 필터·모아보기·그룹 화면은 다음 단계(WBS 3.3·3.7-2)

export function LedgerView() {
  const groups = useCategories();
  const [months, setMonths] = useState<string[] | null>(null);
  const [month, setMonth] = useState<string>("");
  const [data, setData] = useState<MonthList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<LedgerItem | "new" | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);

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
      setMonth((cur) => (prefer && ms.includes(prefer) ? prefer : ms.includes(cur) ? cur : (ms[0] ?? "")));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "불러오지 못했어요.");
    }
  }, []);

  const loadMonth = useCallback(async (m: string) => {
    if (!m) return setData(null);
    try {
      setData(await api.get<MonthList>(`/transactions?month=${m}`));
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

  async function onSaved(date: string, message: string) {
    setEditing(null);
    setNotice(message);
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

  const s = data?.summary;
  const days = groupByDay(data?.items ?? []);
  return (
    <div className="band">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <MonthSelect months={months} value={month} onChange={(m) => { setData(null); setMonth(m); }} />
        <Button onClick={() => setEditing("new")}>+ 직접 입력</Button>
      </div>
      {notice && <Notice className="mb-4">{notice}</Notice>}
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
        // 구분 칩·금액 칸 폭을 고정해 행마다 칩이 같은 자리에 오게 한다(금액은 천만 원대까지 한 줄).
        // 좁은 화면에서는 내용 칸을 넓히려고 시각 칸을 뺀다
        "grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_3.6em_7.2em] sm:grid-cols-[3.6em_minmax(0,1fr)_3.6em_7.2em] items-center gap-2.5 border-b border-grey py-2 text-left hover:bg-soft focus-visible:outline-3 focus-visible:outline-ring",
        transfer && "text-mut",
      )}
    >
      <span className="num hidden text-[13px] text-mut sm:block">{t.time === "00:00:00" ? "" : t.time.slice(0, 5)}</span>
      <span>
        <b className="block truncate font-medium">{t.description || "(내용 없음)"}</b>
        <small className="text-xs text-mut">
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
