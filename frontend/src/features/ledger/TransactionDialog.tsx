"use client";

import { useRef, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { CategoryGroupTree, LedgerItem, Nature } from "@/api/types";
import { AS_TRANSFER, CategorySelect } from "@/components/CategorySelect";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckField, Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Notice } from "@/components/ui/status";
import { Textarea } from "@/components/ui/textarea";
import { formatTimeTyping, parseTime } from "@/lib/time";

// 직접 입력 · 수정 시트 (01장 FR-LED-05·06, 04장 4절). 항상 내 개인 가계부에 저장한다.
// 새로 입력: 날짜(기본 오늘)·분류·내용·금액(양수)·결제수단(쓴 적 있는 목록에서 고르거나 새로 입력, 빈칸이면 현금). 구분은 소분류 구분을 따른다.
// 수정: 같은 칸 + 구분 직접 지정 + 이체(집계 제외)로 바꾸기 + 삭제. 가져온 내역을 지우면 숨김(다시 가져와도 안 생김).

const EXPENSE_NATURES = [
  ["variable", "변동"],
  ["fixed", "고정"],
  ["saving", "저축성"],
] as const satisfies readonly (readonly [Nature, string])[];

type ApplyTo = "this" | "all" | "from";
const APPLY_TO = [
  ["this", "이 내역만"],
  ["all", "전체"],
  ["from", "이 날짜부터"],
] as const satisfies readonly (readonly [ApplyTo, string])[];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** 입력 길이 제한 — 서버 검증(LedgerController.TxRequest, TransactionCommandService)과 같은 값 */
export const TX_LIMITS = { description: 500, paymentMethod: 200, memo: 1000, amountDigits: 11 } as const;
const digits = (s: string) => s.replace(/[^\d]/g, "").slice(0, TX_LIMITS.amountDigits);

/** 필수 칸: 날짜·분류·금액 (01장 FR-LED-05). 내용·시간·결제수단·메모는 선택 */
type FieldErrors = Partial<Record<"date" | "time" | "category" | "amount", string>>;
const FIELD_IDS = { date: "tx-date", time: "tx-time", category: "tx-category", amount: "tx-amount" } as const;

function findCategory(groups: CategoryGroupTree[], id: string): { income: boolean; nature: Nature } | null {
  for (const g of groups) for (const c of g.categories) if (c.id === id) return { income: g.type === "income", nature: c.nature };
  return null;
}
const withCommas = (s: string) => (s ? Number(s).toLocaleString("ko-KR") : "");

export function TransactionDialog({
  item,
  groups,
  paymentMethods,
  onClose,
  onSaved,
}: {
  /** null = 닫힘, "new" = 새로 입력, 그 외 = 수정할 내역 */
  item: LedgerItem | "new" | null;
  groups: CategoryGroupTree[];
  /** 쓴 적 있는 결제수단(많이 쓴 순) — 자동완성 목록 */
  paymentMethods: string[];
  onClose: () => void;
  /** 저장·삭제 뒤 — 저장한 날짜의 달로 목록을 새로 고친다 */
  onSaved: (date: string, message: string) => void;
}) {
  const editing = item !== null && item !== "new" ? item : null;
  const [date, setDate] = useState(editing?.date ?? today());
  // 시간 없음은 00:00:00으로 저장돼 있어 빈칸으로 보여 준다
  const [time, setTime] = useState(editing && editing.time !== "00:00:00" ? editing.time.slice(0, 5) : "");
  const [category, setCategory] = useState(editing ? (editing.kind === "transfer" ? AS_TRANSFER : (editing.category?.id ?? "")) : "");
  const [nature, setNature] = useState<Nature | null>(editing?.kind === "expense" ? editing.nature : null);
  const [description, setDescription] = useState(editing?.description ?? "");
  const [amount, setAmount] = useState(editing ? String(Math.abs(editing.amount)) : "");
  const [payment, setPayment] = useState(editing?.paymentMethod ?? "");
  const [memo, setMemo] = useState(editing?.memo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const contentRef = useRef<HTMLDivElement>(null);
  /** 고친 칸의 오류 문구는 바로 지운다 */
  const clear = (k: keyof FieldErrors) => setFieldErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));

  /** 고른 소분류가 수입이면 구분 고르기를 숨긴다 */
  const picked = findCategory(groups, category);
  const refund = editing !== null && editing.kind === "expense" && editing.amount < 0;
  // 가져온 내역을 고칠 때 "다음에도 이 내용은 이 분류로" — 내용 전체를 키워드로 규칙 저장(05장 7절과 같은 규칙). 기본은 꺼 둔다
  const [saveRule, setSaveRule] = useState(false);
  const canSaveRule = editing?.source === "import" && !!description.trim() && !!category && category !== AS_TRANSFER;
  // 같은 내용(완전 일치)의 다른 내역도 분류·구분을 같이 바꿀 범위. 날짜·금액·메모는 이 내역만 바뀐다
  const [applyTo, setApplyTo] = useState<ApplyTo>("this");
  const canApplyToSame = editing !== null && !!description.trim();

  async function save() {
    const value = Number(digits(amount));
    const parsedTime = parseTime(time);
    // 필수 칸(날짜·분류·금액): 비었으면 칸 아래에 알리고 첫 칸으로 이동
    const missing: FieldErrors = {
      ...(!date && { date: "날짜를 입력해 주세요." }),
      ...(parsedTime === null && { time: "0:00~23:59로 입력해 주세요. (예: 1430)" }),
      ...(!category && { category: "분류를 골라 주세요." }),
      ...(!value && { amount: "금액을 입력해 주세요." }),
    };
    setFieldErrors(missing);
    const first = (["date", "time", "category", "amount"] as const).find((k) => missing[k]);
    if (first) {
      document.getElementById(FIELD_IDS[first])?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      date,
      time: parsedTime ? `${parsedTime}:00` : null,
      categoryId: category === AS_TRANSFER ? null : category,
      asTransfer: category === AS_TRANSFER,
      nature: picked && !picked.income ? nature : null,
      description,
      amount: refund ? -value : value,
      paymentMethod: payment,
      memo,
    };
    try {
      if (!editing) {
        await api.post("/transactions", body);
        onSaved(date, "추가했어요.");
        return;
      }
      const scope = canApplyToSame ? applyTo : "this";
      const res = await api.patch<{ alsoUpdated: number }>(`/transactions/${editing.id}?applyTo=${scope}`, body);
      const also = res?.alsoUpdated ? ` 같은 내용 ${res.alsoUpdated}건도 바꿨어요.` : scope !== "this" ? " 같은 내용의 다른 내역은 없었어요." : "";
      // 규칙은 내역 저장 뒤에 — 내역은 저장됐는데 규칙만 실패하면 그 사실만 알린다
      if (canSaveRule && saveRule) {
        try {
          await api.post("/rules", { keyword: description.trim(), categoryId: category, nature: body.nature });
        } catch {
          onSaved(date, `고쳤어요.${also} 규칙은 저장하지 못했어요.`);
          return;
        }
        onSaved(date, `고쳤어요.${also} 다음 가져오기부터 이 분류로 들어가요.`);
        return;
      }
      onSaved(date, `고쳤어요.${also}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    setBusy(true);
    try {
      await api.del(`/transactions/${editing.id}`);
      onSaved(editing.date, "지웠어요.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "지우지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={item !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        ref={contentRef}
        // 제목만 고정, 입력 칸과 아래 버튼은 함께 스크롤
        className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-[480px]"
        // 열릴 때 첫 칸(날짜)에 커서를 두지 않고 창 자체에 포커스 — Tab으로 칸을 순서대로 이동
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          contentRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{editing ? "내역 고치기" : "직접 입력"}</DialogTitle>
          <DialogDescription>
            {editing ? (editing.source === "import" ? "엑셀에서 가져온 내역이에요." : "직접 입력한 내역이에요.") : "내 가계부에 바로 저장돼요."}
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-6 grid content-start gap-4 overflow-y-auto px-6 py-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label="날짜" htmlFor={FIELD_IDS.date} required error={fieldErrors.date}>
              <Input
                id={FIELD_IDS.date}
                type="date"
                value={date}
                aria-required
                aria-invalid={!!fieldErrors.date}
                onChange={(e) => {
                  setDate(e.target.value);
                  clear("date");
                }}
              />
            </Field>
            <Field label="시간" htmlFor={FIELD_IDS.time} error={fieldErrors.time}>
              <Input
                id={FIELD_IDS.time}
                inputMode="numeric"
                className="num"
                placeholder="예: 14:30"
                maxLength={5}
                value={time}
                aria-invalid={!!fieldErrors.time}
                onChange={(e) => {
                  setTime(formatTimeTyping(e.target.value));
                  clear("time");
                }}
                // 칸을 벗어날 때 읽을 수 있는 값이면 HH:mm으로 다듬는다(930 → 09:30)
                onBlur={() => {
                  const t = parseTime(time);
                  if (t !== null) setTime(t);
                }}
              />
            </Field>
          </div>
          <Field label="분류" htmlFor={FIELD_IDS.category} required error={fieldErrors.category}>
            <CategorySelect
              id={FIELD_IDS.category}
              invalid={!!fieldErrors.category}
              groups={groups}
              value={category}
              onChange={(v) => {
                setCategory(v);
                setNature(null);
                clear("category");
              }}
              allowTransfer={editing !== null}
            />
          </Field>
          {/* 구분 칸은 항상 자리를 차지한다(분류를 고르기 전엔 흐리게) — 분류를 고를 때 아래 칸이 움직이지 않게 */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="구분">
              {picked && !picked.income ? (
                <Segmented fill label="구분" value={nature ?? picked.nature} onChange={(v) => setNature(v)} options={EXPENSE_NATURES} />
              ) : (
                <Segmented
                  fill
                  label="구분"
                  disabled
                  value={category === AS_TRANSFER ? "transfer" : picked?.income ? "income" : ""}
                  onChange={() => {}}
                  options={category === AS_TRANSFER ? [["transfer", "이체 (합계 제외)"]] : picked?.income ? [["income", "수입"]] : EXPENSE_NATURES}
                />
              )}
            </Field>
            <Field
              label="금액"
              htmlFor={FIELD_IDS.amount}
              required
              error={fieldErrors.amount}
              help={refund ? "환불(−)로 저장돼요" : undefined}
            >
            <Input
              id={FIELD_IDS.amount}
              inputMode="numeric"
              className="num text-right"
              value={withCommas(digits(amount))}
              aria-required
              aria-invalid={!!fieldErrors.amount}
              onChange={(e) => {
                setAmount(digits(e.target.value));
                clear("amount");
              }}
              placeholder="0"
            />
            </Field>
          </div>
          <Field label="내용" htmlFor="tx-desc">
            <Input
              id="tx-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="예: 점심"
              maxLength={TX_LIMITS.description}
            />
          </Field>
          <Field label="결제수단" htmlFor="tx-pay">
            <Combobox
              id="tx-pay"
              aria-label="결제수단"
              options={paymentMethods.map((p) => ({ value: p, label: p }))}
              value={payment}
              onChange={setPayment}
              allowCustom
              maxLength={TX_LIMITS.paymentMethod}
              placeholder="현금 (검색하거나 새로 입력)"
              emptyText={"쓴 적 있는 결제수단이 없어요.\n이름을 입력하면 새로 쓸 수 있어요."}
            />
          </Field>
          <Field label="메모" htmlFor="tx-memo">
            <Textarea id="tx-memo" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={TX_LIMITS.memo} />
          </Field>
          {editing && (
            <Field
              label="같은 내용의 다른 내역"
              help={
                canApplyToSame ? (
                  <>
                    내용이 &ldquo;{description.trim()}&rdquo;인 내역의 분류·구분도 같이 바꿔요.
                    <br />
                    날짜·금액·메모는 이 내역만 바뀌어요.
                  </>
                ) : (
                  "내용이 비어 있으면 이 내역만 바꿀 수 있어요."
                )
              }
            >
              <Segmented
                fill
                label="같은 내용의 다른 내역"
                disabled={!canApplyToSame}
                value={canApplyToSame ? applyTo : "this"}
                onChange={(v) => setApplyTo(v)}
                options={APPLY_TO}
              />
            </Field>
          )}
          {editing?.source === "import" && (
            <CheckField>
              <Checkbox checked={canSaveRule && saveRule} disabled={!canSaveRule} onCheckedChange={(v) => setSaveRule(v === true)} />
              다음에 엑셀로 가져올 때도 &ldquo;{description.trim()}&rdquo;은(는) 이 분류로
            </CheckField>
          )}
          {error && <Notice tone="signal">{error}</Notice>}
        {/* 버튼은 고정하지 않고 입력 칸 아래에 둔다(스크롤해서 내려가면 보임) */}
        <DialogFooter className="mt-2 pb-1 sm:justify-between">
          {editing ? (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)} disabled={busy}>
              삭제
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose} disabled={busy}>
              취소
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? "저장하는 중…" : editing ? "저장" : "추가"}
            </Button>
          </div>
        </DialogFooter>
        </div>
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="이 내역을 지울까요?"
          description={
            editing?.source === "import"
              ? "가져온 내역은 숨김으로 바뀌어요. 같은 파일을 다시 가져와도 다시 생기지 않아요."
              : "지운 내역은 되돌릴 수 없어요."
          }
          confirmLabel="삭제"
          destructive
          onConfirm={remove}
        />
      </DialogContent>
    </Dialog>
  );
}
