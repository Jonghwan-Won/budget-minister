"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { LedgerScope } from "@/api/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { getMe, getUnmappedSummary } from "@/mocks/api";

// 가계부 전환: 내 가계부 / 그룹 (04_화면설계서.md 1절 "가계부 전환·사람 표시 원칙")
// 고른 쪽은 이 브라우저에 기억한다. 그룹이 없으면 전환이 보이지 않고 항상 내 가계부.
const KEY = "bm.ledgerScope";

const Ctx = createContext<{ scope: LedgerScope; setScope: (s: LedgerScope) => void; groupName: string | null }>({
  scope: "me",
  setScope: () => {},
  groupName: null,
});

export function LedgerScopeProvider({ children }: { children: React.ReactNode }) {
  const groupName = getMe().group?.name ?? null;
  const [scope, setScopeState] = useState<LedgerScope>("me");

  useEffect(() => {
    // 저장된 선택은 브라우저에서만 읽을 수 있어 마운트 후 반영한다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (groupName && localStorage.getItem(KEY) === "group") setScopeState("group");
  }, [groupName]);

  const setScope = (s: LedgerScope) => {
    setScopeState(s);
    localStorage.setItem(KEY, s);
  };

  return <Ctx.Provider value={{ scope: groupName ? scope : "me", setScope, groupName }}>{children}</Ctx.Provider>;
}

export const useLedgerScope = () => useContext(Ctx);

export function LedgerSwitch() {
  const { scope, setScope, groupName } = useLedgerScope();
  if (!groupName) return null;
  const options: [LedgerScope, string][] = [
    ["me", "내 가계부"],
    ["group", groupName],
  ];
  return (
    <div className="flex" role="group" aria-label="가계부 전환">
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={scope === value}
          onClick={() => setScope(value)}
          className={cn(
            "min-h-11 border-2 border-line px-3.5 text-sm font-bold not-first:-ml-0.5",
            scope === value ? "bg-ink text-background" : "bg-background text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** 그룹 화면 위 안내: 연결 안 된 내 분류가 있으면 그 내역은 "미분류"로 보인다 (02장 9.6) */
export function UnmappedNotice() {
  const { scope } = useLedgerScope();
  if (scope !== "group") return null;
  const { categories, transactions } = getUnmappedSummary();
  if (!categories) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-l-[6px] border-signal bg-soft px-3.5 py-2.5 text-sm">
      <span>
        연결 안 된 내 분류가 {categories}개 있어요. 이 분류로 공유한 내 내역 {transactions}건은 그룹에서 &ldquo;미분류&rdquo;로 보여요.
      </span>
      <Link href="/settings#mapping" className="font-bold underline">
        연결하기
      </Link>
    </div>
  );
}
