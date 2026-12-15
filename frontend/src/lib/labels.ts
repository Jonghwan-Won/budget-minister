import type { ImportStatus, Nature, RecurringStatus } from "@/api/types";

export const NATURE_LABEL: Record<Nature, string> = {
  income: "수입",
  saving: "저축성",
  fixed: "고정",
  variable: "변동",
};

export const RECURRING_LABEL: Record<RecurringStatus, string> = {
  paid: "출금됨",
  amount_diff: "금액 다름",
  pending: "예정",
  missed: "미출금",
  skipped: "건너뜀",
};

export const IMPORT_LABEL: Record<ImportStatus, string> = {
  new: "신규",
  changed: "변경",
  suspect: "의심",
  excluded: "제외",
  duplicate: "중복",
};

export const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월`;
export const WEEKDAYS = "일월화수목금토";
