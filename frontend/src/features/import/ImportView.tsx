"use client";

import { FileSpreadsheetIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api } from "@/api/client";
import type {
  CategoryGroupTree,
  ImportApplyResult,
  ImportBatchRecord,
  ImportDecision,
  ImportJudgedRow,
  ImportPreview,
  ImportStatus,
  Nature,
} from "@/api/types";
import { NatureChip, SectionTitle } from "@/components/kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, LoadingState, Notice } from "@/components/ui/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { IMPORT_LABEL } from "@/lib/labels";
import { won } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AS_TRANSFER, type ClassifyChoice, ClassifyDialog } from "./ClassifyDialog";
import { ImportParseError, parseWorkbook, type RawRow } from "./parse";

// SCR-50 엑셀 가져오기 — 실제 데이터 (05_엑셀가져오기_설계.md).
// 파일은 브라우저에서만 읽고, 서버에는 행 값만 보낸다. 미리보기는 서버에 저장되지 않는다(무상태).
// 분류를 직접 고친 행(override)과 사용자가 바꾼 체크는 브라우저가 index로 들고 있다가 반영 때 decisions로 보낸다.
// 규칙을 저장하면 같은 rows로 미리보기를 다시 받아, 직접 고치지 않은 행만 새 판정으로 바꾼다(05장 7절).

type RowOverride = { categoryId: string } | { asTransfer: true };
const REVIEW_REASON = "미분류 · 확인 필요";
/** 직접 고칠 수 있는 행: 신규·변경·제외 (의심은 분류를 유지, 중복은 반영 안 함) */
const editable = (r: ImportJudgedRow) => r.status === "new" || r.status === "changed" || r.status === "excluded";

const STATUS_BADGE = {
  new: "solid",
  changed: "signal",
  suspect: "signal",
  excluded: "muted",
  duplicate: "muted",
} as const satisfies Record<ImportStatus, string>;

type Filter = "all" | "review" | ImportStatus;
const FILTERS: [Filter, string][] = [
  ["all", "전체"],
  ["new", "신규"],
  ["review", "분류 필요"],
  ["changed", "변경"],
  ["suspect", "의심"],
  ["excluded", "제외"],
  ["duplicate", "중복"],
];
const PAGE = 300;

export function ImportView() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<RawRow[] | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<ImportBatchRecord[] | null>(null);
  const [confirmApply, setConfirmApply] = useState(false);
  const [undoTarget, setUndoTarget] = useState<ImportBatchRecord | null>(null);
  const [forceTarget, setForceTarget] = useState<{ batch: ImportBatchRecord; message: string } | null>(null);
  const [groups, setGroups] = useState<CategoryGroupTree[]>([]);
  const [overrides, setOverrides] = useState<Record<number, RowOverride>>({});
  const [touched, setTouched] = useState<Record<number, true>>({});
  const [editing, setEditing] = useState<ImportJudgedRow | null>(null);

  useEffect(() => {
    api.get<CategoryGroupTree[]>("/categories").then(setGroups).catch(() => setGroups([]));
  }, []);

  /** 소분류 id → 표시용 이름·구분 */
  const categoryInfo = useMemo(() => {
    const m = new Map<string, { groupName: string; name: string; nature: CategoryGroupTree["categories"][number]["nature"]; income: boolean }>();
    for (const g of groups) for (const c of g.categories) m.set(c.id, { groupName: g.name, name: c.name, nature: c.nature, income: g.type === "income" });
    return m;
  }, [groups]);

  const isReview = useCallback(
    (r: ImportJudgedRow) => r.status === "new" && r.result.reason === REVIEW_REASON && !overrides[r.index],
    [overrides],
  );

  const loadHistory = useCallback(() => {
    api
      .get<ImportBatchRecord[]>("/imports")
      .then(setHistory)
      .catch((e: unknown) => {
        setHistory([]);
        setError(e instanceof ApiError ? e.message : "가져오기 기록을 불러오지 못했어요.");
      });
  }, []);
  useEffect(loadHistory, [loadHistory]);

  /** keep = 같은 파일을 다시 판정한 경우: 사용자가 바꾼 체크는 그대로, 나머지는 새 기본값 */
  const showPreview = (p: ImportPreview, keep = false) => {
    setPreview(p);
    setSelected((prev) => Object.fromEntries(p.rows.map((r) => [r.index, keep && touched[r.index] ? prev[r.index] : r.selected])));
    if (!keep) {
      setOverrides({});
      setTouched({});
      setLimit(PAGE);
    }
  };

  async function saveChoice(row: ImportJudgedRow, choice: ClassifyChoice) {
    setEditing(null);
    const override: RowOverride = choice.value === AS_TRANSFER ? { asTransfer: true } : { categoryId: choice.value };
    setOverrides((o) => ({ ...o, [row.index]: override }));
    setTouched((t) => ({ ...t, [row.index]: true }));
    setSelected((s) => ({ ...s, [row.index]: true }));
    if (!choice.saveRule || !rows) return;
    setBusy(true);
    try {
      await api.post("/rules", { keyword: row.description, categoryId: choice.value });
      showPreview(await api.post<ImportPreview>("/imports/preview", { rows }), true);
      setNotice(`규칙을 저장했어요: “${row.description}”. 같은 내용의 다른 행도 다시 분류했어요.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "규칙을 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  /** 올린 파일과 검토 내역을 지운다(서버에는 저장된 게 없다) */
  function clearFile() {
    setPreview(null);
    setRows(null);
    setFileName("");
    setFilter("all");
  }

  async function onFile(file: File) {
    setError(null);
    setNotice(null);
    setPreview(null);
    setBusy(true);
    try {
      const parsed = parseWorkbook(await file.arrayBuffer());
      setFileName(file.name);
      setRows(parsed);
      showPreview(await api.post<ImportPreview>("/imports/preview", { rows: parsed }));
    } catch (e) {
      setRows(null);
      setError(e instanceof ImportParseError || e instanceof ApiError ? e.message : "파일을 읽지 못했어요.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function apply() {
    if (!rows || !preview) return;
    setBusy(true);
    setError(null);
    const decisions: ImportDecision[] = preview.rows
      .filter((r) => r.selectable && (overrides[r.index] || selected[r.index] !== r.selected))
      .map((r) => ({ index: r.index, selected: selected[r.index], ...(overrides[r.index] ? { override: overrides[r.index] } : {}) }));
    try {
      const res = await api.post<ImportApplyResult>("/imports", { fileName, basis: preview.basis, rows, decisions });
      setNotice(
        `반영했어요. 추가 ${res.added}건, 숨김 ${res.hidden}건(다음 가져오기에서 중복 처리), 수정 ${res.updated}건, 중복 ${res.skipped}건 건너뜀.`,
      );
      clearFile();
      loadHistory();
    } catch (e) {
      if (e instanceof ApiError && e.code === "PREVIEW_STALE" && e.details) {
        showPreview(e.details as ImportPreview);
        setError(e.message);
      } else {
        setError(e instanceof ApiError ? e.message : "반영하지 못했어요.");
      }
    } finally {
      setBusy(false);
    }
  }

  /** force = 가져온 뒤 고친 내역이 있어도 되돌린다(확인창에서 한 번 더 물은 뒤) */
  async function undo(batch: ImportBatchRecord, force = false) {
    setError(null);
    try {
      const res = await api.post<{ deleted: number; restored: number }>(`/imports/${batch.id}/undo${force ? "?force=true" : ""}`);
      setNotice(`되돌렸어요. 삭제 ${res.deleted}건, 복원 ${res.restored}건.`);
      loadHistory();
    } catch (e) {
      if (e instanceof ApiError && e.code === "EDITED_AFTER_IMPORT") {
        setForceTarget({ batch, message: e.message });
        return;
      }
      setError(e instanceof ApiError ? e.message : "되돌리지 못했어요.");
    }
  }

  const visible = useMemo(() => {
    if (!preview) return [];
    return preview.rows.filter((r) =>
      filter === "all" ? true : filter === "review" ? isReview(r) : r.status === filter,
    );
  }, [preview, filter, isReview]);
  /** 신규 중 분류를 못 찾아 기타로 들어갈 행(직접 고친 행 제외) */
  const reviewCount = preview ? preview.rows.filter(isReview).length : 0;
  const selectedCount = preview ? preview.rows.filter((r) => r.selectable && selected[r.index]).length : 0;

  /** 헤더 체크박스: 지금 걸러 보이는 행 중 반영할 수 있는 행 전체 */
  const visibleSelectable = visible.filter((r) => r.selectable);
  const visibleChecked = visibleSelectable.filter((r) => selected[r.index]).length;
  const headerChecked: boolean | "indeterminate" =
    visibleChecked === 0 ? false : visibleChecked === visibleSelectable.length ? true : "indeterminate";
  const toggleAllVisible = () => {
    const next = headerChecked !== true;
    setSelected((s) => ({ ...s, ...Object.fromEntries(visibleSelectable.map((r) => [r.index, next])) }));
    setTouched((t) => ({ ...t, ...Object.fromEntries(visibleSelectable.map((r) => [r.index, true as const])) }));
  };
  const hasChanges = Object.keys(overrides).length > 0 || Object.keys(touched).length > 0;

  return (
    <div className="band">
      {/* 탭 아래 괘선과 겹치지 않게 섹션 제목 없이 둔다. 파일을 고르면 파일명·건수·X(지우기)로 바뀐다 */}
      <section className="mb-10">
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.xls"
          className="sr-only"
          id="import-file"
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
        {rows ? (
          <div className="flex min-h-11 items-center gap-3 border-2 border-line py-1 pr-1 pl-4">
            <FileSpreadsheetIcon className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block truncate font-bold" title={fileName}>{fileName}</b>
              <small className="text-xs text-mut">
                전체 <span className="num">{rows.length.toLocaleString("ko-KR")}</span>건
              </small>
            </span>
            <Button variant="ghost" size="icon" onClick={clearFile} disabled={busy} aria-label="올린 파일 지우기">
              <XIcon />
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button asChild disabled={busy}>
              <label htmlFor="import-file">{busy ? "읽는 중…" : "엑셀 파일 선택"}</label>
            </Button>
            <span className="text-[13px] text-mut">
              뱅크샐러드 앱 › 설정 › 데이터 내보내기로 받은 .xlsx 파일을 골라 주세요.
              <br />
              파일은 이 브라우저에서만 읽어요. 서버에는 날짜·금액·내용 같은 행 값만 보내요.
            </span>
          </div>
        )}
        {error && <Notice tone="signal" className="mt-4">{error}</Notice>}
        {notice && (
          <Notice className="mt-4">
            <span>{notice}</span>
            <Link href="/ledger" className="font-bold underline">
              내역 보기
            </Link>
          </Notice>
        )}
      </section>

      {busy && !preview && <LoadingState>파일을 읽고 분류하는 중이에요.</LoadingState>}

      {preview && (
        <section className="mb-10">
          <SectionTitle>검토</SectionTitle>
          <p className="mt-0 mb-3 text-[13px] leading-relaxed text-mut">
            <b className="text-ink">상태</b>는 기존 내역과 비교한 결과예요.
            <br />
            신규·변경·의심은 반영하고, 제외(내 계좌 간 이체·카드대금·0원)는 내역에 회색으로 남기되 합계에서 빼고, 중복은 건너뛰어요.
            <br />
            짝 없는 이체는 돈이 실제로 오간 것으로 보고, 나간 돈은 지출·들어온 돈은 수입으로 넣어요.
            <br />
            <b className="text-signal">분류 필요</b>는 분류를 못 찾아 &ldquo;기타&rdquo;로 들어갈 행이에요.
            <br />
            분류 칸을 눌러 고치고, &ldquo;다음에도 이 분류로&rdquo;를 켜 두면 같은 내용의 다른 행과 다음 파일도 자동으로 분류돼요.
          </p>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            {/* 상태별 건수를 겸한 거르기 버튼. 고른 것은 검정 채움, 0건은 흐리게 */}
            <div role="group" aria-label="상태로 거르기" className="flex flex-wrap gap-2">
              {FILTERS.map(([v, label]) => {
                const n = v === "all" ? preview.rows.length : v === "review" ? reviewCount : preview.counts[v];
                const on = filter === v;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { setFilter(v); setLimit(PAGE); }}
                    className={cn(
                      "min-h-11 cursor-pointer border-2 px-3 text-sm font-bold whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      on ? "border-ink bg-ink text-background" : "border-line bg-background hover:bg-soft",
                      !on && n === 0 && "border-grey text-mut",
                      !on && n > 0 && (v === "review" || v === "changed" || v === "suspect") && "border-signal text-signal",
                    )}
                  >
                    {label} <span className="num">{n.toLocaleString("ko-KR")}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-mut">
                {Object.keys(overrides).length > 0 && (
                  <>
                    직접 수정 <span className="num">{Object.keys(overrides).length.toLocaleString("ko-KR")}</span>건 ·{" "}
                  </>
                )}
                <span className="num">{selectedCount.toLocaleString("ko-KR")}</span>건 반영
              </span>
              <Button variant="ghost" onClick={() => showPreview(preview)} disabled={busy || !hasChanges}>
                초기화
              </Button>
              <Button onClick={() => setConfirmApply(true)} disabled={busy}>
                {busy ? "반영하는 중…" : "반영"}
              </Button>
            </div>
          </div>
          {visible.length === 0 ? (
            <EmptyState>해당하는 행이 없어요.</EmptyState>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-11">
                      <Checkbox
                        checked={headerChecked}
                        disabled={visibleSelectable.length === 0}
                        onCheckedChange={toggleAllVisible}
                        aria-label="보이는 행 전체 반영"
                      />
                    </TableHead>
                    <TableHead className="w-16">상태</TableHead>
                    <TableHead>일시</TableHead>
                    <TableHead>내용</TableHead>
                    <TableHead>분류</TableHead>
                    <TableHead className="text-right">금액</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.slice(0, limit).map((r) => (
                    <PreviewRowView
                      key={r.index}
                      r={r}
                      review={isReview(r)}
                      override={overrideView(overrides[r.index], categoryInfo)}
                      checked={!!selected[r.index]}
                      onCheck={(v) => {
                        setSelected((s) => ({ ...s, [r.index]: v }));
                        setTouched((t) => ({ ...t, [r.index]: true }));
                      }}
                      onEdit={editable(r) && groups.length > 0 && !busy ? () => setEditing(r) : undefined}
                    />
                  ))}
                </TableBody>
              </Table>
              {visible.length > limit && (
                <Button variant="outline" className="mt-3" onClick={() => setLimit((l) => l + PAGE)}>
                  + 더 보기 (<span className="num">{limit.toLocaleString("ko-KR")} / {visible.length.toLocaleString("ko-KR")}</span>)
                </Button>
              )}
            </>
          )}
        </section>
      )}

      <section>
        <SectionTitle note="되돌리면 그때 추가된 내역은 지워지고 수정된 내역은 원래대로 돌아가요">가져오기 기록</SectionTitle>
        {!history ? (
          <LoadingState />
        ) : history.length === 0 ? (
          <EmptyState>아직 가져온 파일이 없어요.</EmptyState>
        ) : (
          history.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-grey py-2">
              <span>
                <b className="block font-medium">{b.fileName}</b>
                <small className="text-xs text-mut">
                  <span className="num">{localTime(b.importedAt)}</span> · 추가 {b.added} · 숨김 {b.hidden} · 수정 {b.updated} · 중복 {b.skipped}
                </small>
              </span>
              {b.status === "undone" ? (
                <Badge variant="muted">되돌림</Badge>
              ) : (
                <Button size="sm" variant="destructive" onClick={() => setUndoTarget(b)}>
                  되돌리기
                </Button>
              )}
            </div>
          ))
        )}
      </section>

      <ClassifyDialog
        key={editing?.index ?? "none"}
        row={editing}
        groups={groups}
        current={editing ? currentValue(overrides[editing.index], editing) : null}
        onClose={() => setEditing(null)}
        onSave={(choice) => editing && saveChoice(editing, choice)}
      />

      <ConfirmDialog
        open={confirmApply}
        onOpenChange={setConfirmApply}
        title="가계부에 반영할까요?"
        description={preview ? applySummary(preview.rows, selected) : undefined}
        confirmLabel="반영"
        onConfirm={() => {
          setConfirmApply(false);
          apply();
        }}
      />

      <ConfirmDialog
        open={undoTarget !== null}
        onOpenChange={(o) => !o && setUndoTarget(null)}
        title="이 가져오기를 되돌릴까요?"
        description={undoTarget ? `${undoTarget.fileName}: 추가된 ${undoTarget.added + undoTarget.hidden}건은 지워지고, 수정된 ${undoTarget.updated}건은 원래대로 돌아가요.` : undefined}
        confirmLabel="되돌리기"
        destructive
        onConfirm={() => undoTarget && undo(undoTarget)}
      />

      <ConfirmDialog
        open={forceTarget !== null}
        onOpenChange={(o) => !o && setForceTarget(null)}
        title="그래도 되돌릴까요?"
        description={forceTarget?.message}
        confirmLabel="수정까지 되돌리기"
        destructive
        onConfirm={() => forceTarget && undo(forceTarget.batch, true)}
      />
    </div>
  );
}

/** 반영 확인창 문구: 체크 상태대로 무엇이 몇 건 생기고 바뀌는지 (건수만 세고 금액은 계산하지 않는다) */
function applySummary(rows: ImportJudgedRow[], selected: Record<number, boolean>) {
  let added = 0;
  let transfers = 0;
  let updated = 0;
  let hidden = 0;
  for (const r of rows) {
    const on = r.selectable && selected[r.index];
    if (r.status === "new" || r.status === "excluded") {
      if (!on) hidden++;
      else if (r.status === "excluded") transfers++;
      else added++;
    } else if ((r.status === "changed" || r.status === "suspect") && on) updated++;
  }
  const n = (v: number) => v.toLocaleString("ko-KR");
  const parts = [`내역 추가 ${n(added)}건`, `이체(합계 제외) ${n(transfers)}건`, `기존 내역 수정 ${n(updated)}건`];
  if (hidden > 0) parts.push(`숨김 ${n(hidden)}건`);
  return `${parts.join(" · ")}. 반영한 뒤에도 아래 가져오기 기록에서 되돌릴 수 있어요.`;
}

/** 서버 시각(UTC 포함 ISO)을 이 기기 시간대의 "YYYY-MM-DD HH:mm"으로 */
function localTime(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

type CategoryInfo = Map<string, { groupName: string; name: string; nature: Nature; income: boolean }>;

/** 직접 고친 분류를 표시용 결과로 (없으면 null) */
interface Shown {
  groupName: string | null;
  categoryName: string | null;
  nature: Nature | null;
  kind: "income" | "expense" | "transfer";
  excludeReason: string | null;
  reason: string;
}

function overrideView(o: RowOverride | undefined, info: CategoryInfo): Shown | null {
  if (!o) return null;
  if ("asTransfer" in o) return { groupName: null, categoryName: null, nature: null, kind: "transfer", excludeReason: "직접 제외", reason: "직접 수정" };
  const c = info.get(o.categoryId);
  if (!c) return null;
  return { groupName: c.groupName, categoryName: c.name, nature: c.nature, kind: c.income ? "income" : "expense", excludeReason: null, reason: "직접 수정" };
}

/** 다이얼로그가 처음 보여 줄 값: 직접 고친 값 → 판정된 분류 → 제외면 이체 */
function currentValue(o: RowOverride | undefined, r: ImportJudgedRow): string | null {
  if (o) return "asTransfer" in o ? AS_TRANSFER : o.categoryId;
  if (r.result.categoryId && r.result.reason !== REVIEW_REASON) return r.result.categoryId;
  return r.result.kind === "transfer" ? AS_TRANSFER : null;
}

function PreviewRowView({
  r,
  review,
  override,
  checked,
  onCheck,
  onEdit,
}: {
  r: ImportJudgedRow;
  review: boolean;
  override: Shown | null;
  checked: boolean;
  onCheck: (v: boolean) => void;
  onEdit?: () => void;
}) {
  const res = r.result;
  const shown: Shown = override ?? { ...res, kind: res.kind === "hidden" ? "transfer" : res.kind };
  const category = (
    <>
      {shown.groupName ? (
        <span className="flex flex-wrap items-center gap-1.5">
          {review && <Badge variant="signal">분류 필요</Badge>}
          {shown.nature && shown.kind !== "income" && !review && <NatureChip nature={shown.nature} />}
          <span>
            {shown.groupName} › {shown.categoryName}
          </span>
        </span>
      ) : (
        <span className="text-mut">{shown.excludeReason}</span>
      )}
      {!review && <small className={cn("block text-xs", override ? "font-bold text-ink" : "text-mut")}>{shown.reason}</small>}
    </>
  );
  return (
    <TableRow className={r.selectable ? undefined : "text-mut"}>
      <TableCell>
        <Checkbox
          checked={checked}
          disabled={!r.selectable}
          onCheckedChange={(v) => onCheck(v === true)}
          aria-label={`${r.description} 반영`}
        />
      </TableCell>
      <TableCell className="w-16">
        <Badge variant={STATUS_BADGE[r.status]}>{IMPORT_LABEL[r.status]}</Badge>
      </TableCell>
      <TableCell className="num text-[13px]">
        {r.date.slice(5)} {r.time.slice(0, 5)}
      </TableCell>
      <TableCell className="max-w-[18em]">
        <b className="block truncate font-medium" title={r.description}>{r.description || "(내용 없음)"}</b>
        <small className="text-xs text-mut">
          {r.raw.type}/{r.raw.cat}
          {r.paymentMethod && ` · ${r.paymentMethod}`}
          {r.status === "suspect" && r.existing && ` · 기존: ${r.existing.description}`}
          {r.status === "changed" && r.existing && ` · 뱅샐 분류 ${r.existing.bkCategory} → ${r.raw.cat}`}
        </small>
      </TableCell>
      <TableCell className="py-0">
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${r.description} 분류 고치기`}
            className="-mx-2 block min-h-11 w-[calc(100%+1rem)] cursor-pointer px-2 py-1.5 text-left hover:bg-soft focus-visible:outline-3 focus-visible:outline-ring"
          >
            {category}
          </button>
        ) : (
          <div className="py-1.5">{category}</div>
        )}
      </TableCell>
      <TableCell className="num text-right">
        {shown.kind === "income" ? "+" : res.amount < 0 && shown.kind === "expense" ? "+" : ""}
        {won(Math.abs(res.amount))}
      </TableCell>
    </TableRow>
  );
}
