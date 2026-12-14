"use client";

import { useEffect, useState } from "react";
import { api } from "@/api/client";
import type { CategoryGroupTree } from "@/api/types";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";

/** "이체 (집계 제외)"를 고르면 이 값 */
export const AS_TRANSFER = "__transfer";

/** 내 분류 체계(GET /categories). 화면마다 한 번 받아 온다 */
export function useCategories() {
  const [groups, setGroups] = useState<CategoryGroupTree[]>([]);
  useEffect(() => {
    api.get<CategoryGroupTree[]>("/categories").then(setGroups).catch(() => setGroups([]));
  }, []);
  return groups;
}

/** 소분류 id → 그 대분류 id */
function groupOf(groups: CategoryGroupTree[], categoryId: string): string | null {
  return groups.find((g) => g.categories.some((c) => c.id === categoryId))?.id ?? null;
}

/**
 * 분류 고르기: 대분류 ▸ 소분류 두 칸(04장 4절 "소분류는 대분류에 연동"). 가져오기 분류 고치기·직접 입력·수정이 같이 쓴다.
 * 대분류 약 15개, 소분류는 대분류마다 10개 안팎이라 검색 칸 없이 Select 두 개로 충분하다.
 * allowTransfer면 대분류 목록 끝에 "이체 (집계 제외)" — 고르면 소분류 칸은 비활성.
 *
 * @param value 소분류 id 또는 AS_TRANSFER, 아직 안 골랐으면 ""
 * @param id    첫 칸(대분류)의 id — 필수값 오류 때 포커스 이동용
 */
export function CategorySelect({
  groups,
  value,
  onChange,
  allowTransfer = false,
  invalid = false,
  id,
}: {
  groups: CategoryGroupTree[];
  value: string;
  onChange: (value: string) => void;
  allowTransfer?: boolean;
  invalid?: boolean;
  id?: string;
}) {
  // 대분류만 고르고 소분류는 아직인 상태를 들고 있는다. 값이 정해져 있으면 값에서 대분류를 읽는다
  const [pickedGroup, setPickedGroup] = useState<string>("");
  const transfer = value === AS_TRANSFER;
  const groupId = transfer ? AS_TRANSFER : ((value && groupOf(groups, value)) || pickedGroup);
  const group = groups.find((g) => g.id === groupId);

  function chooseGroup(next: string) {
    setPickedGroup(next);
    if (next === AS_TRANSFER) return onChange(AS_TRANSFER);
    const g = groups.find((x) => x.id === next);
    // 소분류가 하나뿐이면 바로 고른다(예: 기타 › 기타)
    onChange(g && g.categories.length === 1 ? g.categories[0].id : "");
  }

  return (
    <div data-slot="category-select" className="grid grid-cols-2 gap-3">
      <Select value={groupId || undefined} onValueChange={chooseGroup}>
        <SelectTrigger id={id} aria-label="대분류" aria-invalid={invalid && !groupId ? true : undefined} className="w-full">
          <SelectValue placeholder="대분류" />
        </SelectTrigger>
        <SelectContent className="max-h-[min(60vh,24rem)]">
          {groups.map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.name}
            </SelectItem>
          ))}
          {allowTransfer && (
            <>
              <SelectSeparator />
              <SelectItem value={AS_TRANSFER}>이체 (집계 제외)</SelectItem>
            </>
          )}
        </SelectContent>
      </Select>
      <Select value={transfer ? undefined : value || undefined} onValueChange={onChange} disabled={!group}>
        <SelectTrigger
          aria-label="소분류"
          aria-invalid={invalid && !!groupId && !value ? true : undefined}
          className="w-full"
        >
          <SelectValue placeholder={transfer ? "—" : "소분류"} />
        </SelectTrigger>
        <SelectContent className="max-h-[min(60vh,24rem)]">
          {group?.categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
          <SelectSeparator />
          <p className="m-0 px-3 py-2 text-xs leading-relaxed whitespace-pre-line text-mut">
            {"찾는 분류가 없나요?\n새 분류는 항목 관리에서 등록할 수 있어요. (준비 중)"}
          </p>
        </SelectContent>
      </Select>
    </div>
  );
}
