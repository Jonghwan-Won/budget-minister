"use client";

import { useMemo, useState } from "react";
import type { Transaction } from "@/api/types";
import { ALL, MemberSelect, MonthSelect } from "@/components/filters";
import { MemberBadge, NatureChip } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WEEKDAYS } from "@/lib/labels";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getMembers, getPeriods, getSavedViews, listTransactions } from "@/mocks/api";

// SCR-30 내역 (04_화면설계서.md 4절)
export function LedgerView() {
  const months = getPeriods();
  const members = getMembers();
  const views = getSavedViews();
  const [month, setMonth] = useState(months[0]);
  const [who, setWho] = useState(ALL);
  const [q, setQ] = useState("");
  const [viewId, setViewId] = useState("");
  const { items, summary } = useMemo(
    () => listTransactions({ month, memberId: who === ALL ? null : who, q, viewId }),
    [month, who, q, viewId],
  );
  const memberName = (id: string) => members.find((m) => m.id === id)?.displayName ?? "";
  const days = [...new Set(items.map((t) => t.date))];

  return (
    <div className="band">
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5">
        <MonthSelect months={months} value={month} onChange={setMonth} />
        <MemberSelect members={members} value={who} onChange={setWho} />
        <Input type="search" placeholder="검색 (예: SKT)" aria-label="검색" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="모아보기">
        {views.map((v) => (
          <Button
            key={v.id || "all"}
            size="sm"
            variant={viewId === v.id ? "default" : "outline"}
            className="flex-none rounded-full"
            aria-pressed={viewId === v.id}
            onClick={() => setViewId(v.id)}
          >
            {v.name}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t-4 border-line py-2.5">
        {summary.view ? (
          <>
            <span>
              {views.find((v) => v.id === viewId)?.name} · {summary.view.count}건
            </span>
            <b className="num text-[clamp(20px,3vw,28px)]">{won(summary.view.total)}</b>
          </>
        ) : (
          <>
            <span>수입</span>
            <b className="num text-[clamp(20px,3vw,28px)]">{won(summary.income)}</b>
            <span>쓴 돈</span>
            <b className="num text-[clamp(20px,3vw,28px)] text-signal">{won(summary.consumption)}</b>
            <span>저축</span>
            <b className="num text-[clamp(20px,3vw,28px)]">{won(summary.saving)}</b>
          </>
        )}
      </div>

      <details className="mt-1.5 mb-2.5 border-2 border-line px-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">+ 직접 입력</summary>
        <p className="pb-3 text-sm text-mut">입력 양식은 백엔드 연결 후 만들어요 (FR-LED-05).</p>
      </details>

      {days.length === 0 && <p className="py-9 text-mut">이 달에 해당하는 내역이 없어요.</p>}
      {days.map((d) => {
        const dt = new Date(`${d}T00:00:00`);
        return (
          <div key={d} className="mt-5 border-t-2 border-line">
            <div className="py-2 font-bold">
              {Number(d.slice(5, 7))}월 {Number(d.slice(8))}일 ({WEEKDAYS[dt.getDay()]})
            </div>
            {items
              .filter((t) => t.date === d)
              .map((t) => (
                <Row key={t.id} t={t} memberName={memberName(t.memberId)} />
              ))}
          </div>
        );
      })}
    </div>
  );
}

function Row({ t, memberName }: { t: Transaction; memberName: string }) {
  const sign = t.kind === "income" ? "+" : t.kind === "transfer" ? "" : t.amount < 0 ? "+" : "−";
  return (
    <div className="grid grid-cols-[3.6em_3.2em_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-grey py-2">
      <span className="num text-[13px] text-mut">{t.time.slice(0, 5)}</span>
      <MemberBadge name={memberName} primary={t.memberId === "m-jh"} />
      <span>
        <b className="block truncate font-medium">{t.description}</b>
        <small className="text-xs text-mut">
          {t.category ? `${t.category.groupName} › ${t.category.name}` : t.excludeReason} · {t.paymentMethod}
          {(t.nature === "fixed" || t.nature === "saving") && (
            <>
              {" "}
              · <NatureChip nature={t.nature} />
            </>
          )}
        </small>
      </span>
      <span
        className={cn(
          "num text-right font-bold",
          t.kind === "transfer" && "font-medium text-mut",
          (t.nature === "variable" || t.nature === "fixed") && t.amount > 0 && "text-signal",
        )}
      >
        {sign}
        {won(Math.abs(t.amount))}
        {t.amount < 0 && " 환불"}
        {t.discount > 0 && <small className="block text-[11px] font-normal text-mut">할인 {won(t.discount)}</small>}
        {t.kind === "transfer" && <small className="block text-[11px] font-normal">집계 제외</small>}
      </span>
    </div>
  );
}
