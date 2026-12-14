"use client";

import { useSyncExternalStore } from "react";

// 월간·내역 탭이 같이 쓰는 "보고 있는 달".
// 탭을 옮겨도 고른 달을 유지하고, 브라우저 탭을 새로 열면(세션이 끝나면) 다시 최근 달부터 시작한다.
// Next.js 16은 다녀간 화면을 숨겨 둔 채 상태를 보관하므로(다시 마운트되지 않음), 마운트할 때 한 번 읽는 것으로는
// 안 맞는다. 두 화면이 이 저장소를 구독해 한쪽에서 바꾸면 숨겨진 화면도 같이 바뀌게 한다.
const KEY = "bm.selectedMonth";

let current: string | null | undefined; // undefined = 아직 sessionStorage에서 안 읽음
const listeners = new Set<() => void>();

function read(): string | null {
  if (current === undefined) {
    try {
      current = sessionStorage.getItem(KEY);
    } catch {
      current = null;
    }
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSelectedMonth(month: string) {
  if (!month || month === read()) return;
  current = month;
  try {
    sessionStorage.setItem(KEY, month);
  } catch {
    // 저장소를 못 쓰는 환경이면 이 페이지에서만 기억한다
  }
  listeners.forEach((l) => l());
}

/** 고른 달(없으면 null). 서버 렌더링 때는 null */
export function useSelectedMonth(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** 보여 줄 달: 고른 달이 목록에 있으면 그 달, 아니면 최근 달 */
export function resolveMonth(months: string[], selected: string | null): string {
  return selected && months.includes(selected) ? selected : (months[0] ?? "");
}

/** 오늘이 속한 달(Asia/Seoul) "YYYY-MM" */
export function thisMonth(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit" }).format(new Date());
}
