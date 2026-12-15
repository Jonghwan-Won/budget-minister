"use client";

import type { Member } from "@/api/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ymLabel } from "@/lib/labels";
import { thisMonth } from "@/lib/selected-month";

export const ALL = "all";

export function MonthSelect({ months, value, onChange }: { months: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="월 선택">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {months.map((m) => (
          <SelectItem key={m} value={m}>
            {ymLabel(m)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * 다른 달을 보고 있을 때만 보이는 바로가기: 이번 달 내역이 있으면 이번 달, 없으면 내역이 있는 최근 달로.
 */
export function RecentMonthButton({ months, value, onChange }: { months: string[]; value: string; onChange: (v: string) => void }) {
  const now = thisMonth();
  const target = months.includes(now) ? now : months[0];
  if (!target || value === target) return null;
  return (
    <Button variant="outline" onClick={() => onChange(target)}>
      {target === now ? "이번 달" : "최근 달"}
    </Button>
  );
}

export function MemberSelect({ members, value, onChange }: { members: Member[]; value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="사람">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>함께 보기</SelectItem>
        {members.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.leftAt ? `(나감) ${m.displayName}만` : `${m.displayName}만`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
