"use client";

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  ["review", "확인 필요"],
  ["new", "신규"],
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
  const [undoTarget, setUndoTarget] = useState<ImportBatchRecord | null>(null);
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
      setPreview(null);
      setRows(null);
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

  async function undo(batch: ImportBatchRecord) {
    setError(null);
    try {
      const res = await api.post<{ deleted: number; restored: number }>(`/imports/${batch.id}/undo`);
      setNotice(`되돌렸어요. 삭제 ${res.deleted}건, 복원 ${res.restored}건.`);
      loadHistory();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "되돌리지 못했어요.");
    }
  }

  const visible = useMemo(() => {
    if (!preview) return [];
    return preview.rows.filter((r) =>
      filter === "all" ? true : filter === "review" ? isReview(r) : r.status === filter,
    );
  }, [preview, filter, isReview]);
  /** 확인 필요 행을 뱅샐 "타입/대분류"별로 묶은 건수 — 어떤 매핑·규칙이 모자란지 한눈에 */
  const reviewGroups = useMemo(() => {
    if (!preview) return [];
    const m = new Map<string, number>();
    for (const r of preview.rows) {
      if (!isReview(r)) continue;
      const key = `${r.raw.type}/${r.raw.cat}`;
      m.set(key, (m.get(key) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [preview, isReview]);
  const reviewCount = reviewGroups.reduce((sum, [, n]) => sum + n, 0);
  const selectedCount = preview ? preview.rows.filter((r) => r.selectable && selected[r.index]).length : 0;

  return (
    <div className="band">
      <section className="mb-10">
        <SectionTitle note="뱅크샐러드 앱 › 설정 › 데이터 내보내기로 받은 .xlsx">파일 고르기</SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.xls"
            className="sr-only"
            id="import-file"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          />
          <Button asChild disabled={busy}>
            <label htmlFor="import-file">{busy ? "읽는 중…" : "엑셀 파일 선택"}</label>
          </Button>
          <span className="text-[13px] text-mut">파일은 이 브라우저에서만 읽어요. 서버에는 날짜·금액·내용 같은 행 값만 보내요.</span>
        </div>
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
          <SectionTitle note={fileName}>검토</SectionTitle>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            {(["new", "changed", "suspect", "excluded", "duplicate"] as const).map((s) => (
              <Badge key={s} variant={STATUS_BADGE[s]}>
                {IMPORT_LABEL[s]} {preview.counts[s]}
              </Badge>
            ))}
            {reviewCount > 0 && <Badge variant="signal">확인 필요 {reviewCount}</Badge>}
            {Object.keys(overrides).length > 0 && <Badge variant="outline">직접 수정 {Object.keys(overrides).length}</Badge>}
          </div>
          <p className="mt-0 mb-3 text-[13px] text-mut">
            분류 칸을 누르면 고칠 수 있어요. &ldquo;다음에도 이 분류로&rdquo;를 켜 두면 같은 내용의 다른 행도 함께 바뀌고 다음 파일부터 자동으로 분류돼요.
          </p>
          {reviewGroups.length > 0 && (
            <Notice tone="signal" className="mb-4">
              <span className="font-bold">확인 필요 뱅샐 분류:</span>
              {reviewGroups.map(([key, n]) => (
                <span key={key}>
                  {key} <b className="num">{n}</b>
                </span>
              ))}
            </Notice>
          )}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <Select value={filter} onValueChange={(v) => { setFilter(v as Filter); setLimit(PAGE); }}>
              <SelectTrigger aria-label="상태로 거르기">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FILTERS.map(([v, label]) => (
                  <SelectItem key={v} value={v}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-mut">{selectedCount}건 반영</span>
              <Button variant="outline" onClick={() => { setPreview(null); setRows(null); }} disabled={busy}>
                취소
              </Button>
              <Button onClick={apply} disabled={busy}>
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
                    <TableHead className="w-11">반영</TableHead>
                    <TableHead>상태</TableHead>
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
                  {visible.length - limit}건 더 보기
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
        open={undoTarget !== null}
        onOpenChange={(o) => !o && setUndoTarget(null)}
        title="이 가져오기를 되돌릴까요?"
        description={undoTarget ? `${undoTarget.fileName}: 추가된 ${undoTarget.added + undoTarget.hidden}건은 지워지고, 수정된 ${undoTarget.updated}건은 원래대로 돌아가요.` : undefined}
        confirmLabel="되돌리기"
        destructive
        onConfirm={() => undoTarget && undo(undoTarget)}
      />
    </div>
  );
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
          {shown.nature && shown.kind !== "income" && <NatureChip nature={shown.nature} />}
          <span>
            {shown.groupName} › {shown.categoryName}
          </span>
        </span>
      ) : (
        <span className="text-mut">{shown.excludeReason}</span>
      )}
      <small className={cn("block text-xs", override ? "font-bold text-ink" : "text-mut")}>{shown.reason}</small>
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
      <TableCell>
        <Badge variant={review ? "signal" : STATUS_BADGE[r.status]}>{review ? "확인 필요" : IMPORT_LABEL[r.status]}</Badge>
      </TableCell>
      <TableCell className="num text-[13px]">
        {r.date.slice(5)} {r.time.slice(0, 5)}
      </TableCell>
      <TableCell className="max-w-[18em]">
        <b className="block truncate font-medium">{r.description || "(내용 없음)"}</b>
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
