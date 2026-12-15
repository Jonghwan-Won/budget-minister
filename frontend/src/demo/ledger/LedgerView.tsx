"use client";

import { useMemo, useState } from "react";
import type { Transaction } from "@/api/types";
import { ALL, MemberSelect, MonthSelect } from "@/components/filters";
import { ledgerRowCols, MemberBadge, NatureChip } from "@/components/kit";
import { UnmappedNotice, useLedgerScope } from "@/components/ledger-scope";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckField } from "@/components/ui/field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/status";
import { WEEKDAYS } from "@/lib/labels";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getMe, getMembers, getPeriods, getSavedViews, listTransactions } from "@/mocks/api";

// SCR-30 내역 (04_화면설계서.md 4절, 6-1-2 내역 공유 표시)
export function LedgerView() {
  const { scope } = useLedgerScope();
  const me = getMe();
  const months = getPeriods(scope);
  const members = getMembers();
  const views = getSavedViews();
  const [picked, setMonth] = useState(months[0]);
  const month = months.includes(picked) ? picked : months[0];
  const [who, setWho] = useState(ALL);
  const [q, setQ] = useState("");
  const [viewId, setViewId] = useState("");
  const [open, setOpen] = useState<Transaction | null>(null);
  const { items, summary } = useMemo(
    () => listTransactions({ scope, month, memberId: who === ALL ? null : who, q, viewId }),
    [scope, month, who, q, viewId],
  );
  const memberName = (id: string | null) => members.find((m) => m.id === id)?.displayName ?? "";
  const days = [...new Set(items.map((t) => t.date))];
  const shareDefault = members.find((m) => m.isMe)?.shareByDefault ?? false;

  return (
    <div className="band">
      <UnmappedNotice />
      <div className="mb-3 flex flex-wrap items-center gap-2 sm:mb-[18px] sm:gap-2.5">
        <MonthSelect months={months} value={month} onChange={setMonth} />
        {scope === "group" && <MemberSelect members={members} value={who} onChange={setWho} />}
        <Input
          type="search"
          placeholder="검색 (예: SKT)"
          aria-label="검색"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-[8em] flex-1 sm:w-56 sm:flex-none"
        />
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="모아보기">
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

      {/* 요약 한 줄: 모바일에서는 숫자를 줄여 한두 줄 안에 */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t-4 border-line py-2 text-sm sm:gap-x-4 sm:py-2.5 sm:text-base">
        {summary.view ? (
          <>
            <span>
              {views.find((v) => v.id === viewId)?.name} · {summary.view.count}건
            </span>
            <b className="num text-[clamp(18px,3vw,28px)]">{won(summary.view.total)}</b>
          </>
        ) : (
          <>
            <span>수입</span>
            <b className="num text-[clamp(18px,3vw,28px)]">{won(summary.income)}</b>
            <span>쓴 돈</span>
            <b className="num text-[clamp(18px,3vw,28px)] text-signal">{won(summary.consumption)}</b>
            <span>저축</span>
            <b className="num text-[clamp(18px,3vw,28px)]">{won(summary.saving)}</b>
          </>
        )}
      </div>

      <details className="mt-1.5 mb-2.5 border-2 border-line px-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">+ 직접 입력</summary>
        <form className="grid gap-2.5 pb-3.5 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
          <p className="text-[13px] text-mut sm:col-span-2">
            {scope === "group" ? "그룹 화면에서 입력해도 내 가계부에 저장되고, 분류는 내 분류에서 골라요." : "내 가계부에 저장돼요."}
          </p>
          <Input type="date" aria-label="날짜" defaultValue="2026-12-31" />
          <Input placeholder="분류 (내 분류에서 선택)" aria-label="분류" disabled />
          <Input placeholder="내용" aria-label="내용" />
          <Input type="number" inputMode="numeric" placeholder="금액" aria-label="금액" />
          <Input placeholder="결제수단 (비우면 현금)" aria-label="결제수단" />
          {me.group && (
            <CheckField>
              <Checkbox defaultChecked={shareDefault} aria-label="그룹에 반영" />
              {me.group.name}에 반영
            </CheckField>
          )}
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled>
              추가
            </Button>
            <span className="text-[13px] text-mut">더미 화면이라 저장되지 않아요.</span>
          </div>
        </form>
      </details>

      {days.length === 0 && <EmptyState>이 달에 해당하는 내역이 없어요.</EmptyState>}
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
                <Row key={t.id} t={t} scope={scope} memberName={memberName(t.memberId)} onOpen={() => setOpen(t)} />
              ))}
          </div>
        );
      })}

      <TransactionSheet t={open} groupName={me.group?.name ?? null} ownerName={memberName(open?.memberId ?? null)} onClose={() => setOpen(null)} />
    </div>
  );
}

function Row({ t, scope, memberName, onOpen }: { t: Transaction; scope: "me" | "group"; memberName: string; onOpen: () => void }) {
  const transfer = t.kind === "transfer";
  const sign = t.kind === "income" ? "+" : transfer ? "" : t.amount < 0 ? "+" : "−";
  const unmapped = t.category?.id === "unmapped";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t.description} 보기`}
      className={cn(
        // 칸 고정(kit ledgerRowCols): [시간] [사람] 내용 [구분] 금액 — 칩이 줄마다 같은 자리에 선다
        "grid min-h-11 w-full cursor-pointer items-center gap-2.5 border-b border-grey py-2 text-left hover:bg-soft focus-visible:outline-3 focus-visible:outline-ring",
        ledgerRowCols(scope === "group"),
        transfer && "text-mut",
      )}
    >
      <span className="num hidden text-[13px] text-mut sm:block">{t.time.slice(0, 5)}</span>
      {scope === "group" && (
        <span className="flex">
          <MemberBadge name={memberName} primary={t.mine} />
        </span>
      )}
      <span className="min-w-0">
        <b className="block truncate font-medium">{t.description}</b>
        <small className="block truncate text-xs text-mut">
          {t.category ? (
            <span className={cn(unmapped && "font-bold text-signal")}>{unmapped ? "미분류" : `${t.category.groupName} › ${t.category.name}`}</span>
          ) : (
            t.excludeReason
          )}
          {" · "}
          {t.paymentMethod}
          {scope === "me" && (t.sharedToGroup ? " · 그룹에 반영" : " · 개인만")}
        </small>
      </span>
      <span className="flex justify-end">{t.nature && t.kind !== "income" && <NatureChip nature={t.nature} />}</span>
      <span className="num text-right">
        {/* 빨강은 변동지출에만(UI_GUIDE 빨강 쓰는 법) */}
        <b className={cn("font-bold", transfer && "font-medium", t.nature === "variable" && t.amount > 0 && "text-signal")}>
          {sign}
          {won(Math.abs(t.amount))}
        </b>
        {t.amount < 0 && <small className="block text-[11px] text-mut">환불</small>}
        {t.discount > 0 && <small className="block text-[11px] text-mut">할인 {won(t.discount)}</small>}
        {transfer && <small className="block text-[11px]">집계 제외</small>}
      </span>
    </button>
  );
}

/** 수정 시트: 내 내역은 고칠 수 있고, 다른 구성원 내역은 읽기 전용 (02장 9.5) */
function TransactionSheet({
  t,
  groupName,
  ownerName,
  onClose,
}: {
  t: Transaction | null;
  groupName: string | null;
  ownerName: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!t} onOpenChange={(v) => !v && onClose()}>
      {t && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.description}</DialogTitle>
            <DialogDescription>
              {t.date} {t.time.slice(0, 5)} · {t.paymentMethod} · {won(t.amount)}
            </DialogDescription>
          </DialogHeader>
          {t.mine ? (
            <div className="grid gap-3 text-sm">
              <div>
                <div className="text-[13px] text-mut">내 분류</div>
                {t.personalCategory ? `${t.personalCategory.groupName} › ${t.personalCategory.name}` : t.excludeReason}
              </div>
              {t.personalCategory && t.category && t.category.id !== t.personalCategory.id && (
                <div>
                  <div className="text-[13px] text-mut">그룹 분류 (분류 연결로 정해져요)</div>
                  {t.category.id === "unmapped" ? "미분류" : `${t.category.groupName} › ${t.category.name}`}
                </div>
              )}
              {groupName && (
                <CheckField>
                  <Checkbox defaultChecked={t.sharedToGroup} disabled={t.kind === "hidden"} aria-label="그룹에 반영" />
                  {groupName}에 반영
                </CheckField>
              )}
              <div className="flex flex-wrap gap-2">
                <Button disabled>저장</Button>
                <Button variant="outline" disabled>
                  삭제
                </Button>
                <span className="self-center text-[13px] text-mut">더미 화면이라 저장되지 않아요.</span>
              </div>
            </div>
          ) : (
            <p className="text-sm">
              {ownerName}님의 내역은 {ownerName}님만 고칠 수 있어요.
              {t.category && (
                <span className="mt-2 block text-mut">
                  그룹 분류: {t.category.id === "unmapped" ? "미분류" : `${t.category.groupName} › ${t.category.name}`}
                </span>
              )}
            </p>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
