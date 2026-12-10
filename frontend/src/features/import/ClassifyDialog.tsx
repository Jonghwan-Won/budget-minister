"use client";

import { useState } from "react";
import type { CategoryGroupTree, ImportJudgedRow } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckField, Field } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { won } from "@/lib/money";

/** "이체 (집계 제외)"를 고르면 이 값 */
export const AS_TRANSFER = "__transfer";

export interface ClassifyChoice {
  /** 소분류 id 또는 AS_TRANSFER */
  value: string;
  /** "다음에도 이 내용은 이 분류로" — 내용 전체를 키워드로 규칙 저장 */
  saveRule: boolean;
}

// 분류 수정 다이얼로그 (05_엑셀가져오기_설계.md 7절)
// 대분류 › 소분류 목록 + 이체(집계 제외). 규칙 저장은 기본 체크, 이체를 고르면 규칙은 저장하지 않는다.
// 부모가 행마다 key를 바꿔 새로 그리므로, 고른 값은 열릴 때의 현재 분류로 시작한다.
export function ClassifyDialog({
  row,
  groups,
  current,
  onClose,
  onSave,
}: {
  row: ImportJudgedRow | null;
  groups: CategoryGroupTree[];
  /** 지금 적용된 분류(직접 고친 값 우선) */
  current: string | null;
  onClose: () => void;
  onSave: (choice: ClassifyChoice) => void;
}) {
  const [value, setValue] = useState<string>(current ?? "");
  const [saveRule, setSaveRule] = useState(true);
  const transfer = value === AS_TRANSFER;
  const canSaveRule = !transfer && !!row?.description.trim();

  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>분류 고치기</DialogTitle>
          {row && (
            <DialogDescription>
              {row.description || "(내용 없음)"} · {row.raw.type}/{row.raw.cat} · <span className="num">{won(Math.abs(row.raw.raw))}</span>원
            </DialogDescription>
          )}
        </DialogHeader>
        <Field label="분류">
          <Select value={value} onValueChange={setValue}>
            <SelectTrigger aria-label="분류" className="w-full">
              <SelectValue placeholder="분류를 고르세요" />
            </SelectTrigger>
            <SelectContent className="max-h-[60vh]">
              {groups.map((g) => (
                <SelectGroup key={g.id}>
                  <SelectLabel>{g.name}</SelectLabel>
                  {g.categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {g.name} › {c.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
              <SelectGroup>
                <SelectLabel>집계 제외</SelectLabel>
                <SelectItem value={AS_TRANSFER}>이체 (집계 제외)</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <CheckField>
          <Checkbox checked={canSaveRule && saveRule} disabled={!canSaveRule} onCheckedChange={(v) => setSaveRule(v === true)} />
          다음에도 &ldquo;{row?.description}&rdquo;은(는) 이 분류로
        </CheckField>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button disabled={!value} onClick={() => onSave({ value, saveRule: canSaveRule && saveRule })}>
            적용
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
