"use client";

import type { Member } from "@/api/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ymLabel } from "@/lib/labels";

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
