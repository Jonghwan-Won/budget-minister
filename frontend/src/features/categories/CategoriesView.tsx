"use client";

import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { ApiError, api } from "@/api/client";
import type { CategoryGroupTree, GroupType } from "@/api/types";
import { CategorySelect } from "@/components/CategorySelect";
import { NatureChip } from "@/components/kit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LoadingState, Notice } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const TYPE_TITLE: Record<GroupType, string> = {
  income: "수입",
  saving: "저축성 지출",
  consumption: "소비성 지출 (고정·변동)",
};
const TYPES: GroupType[] = ["income", "saving", "consumption"];
/** 이름 최대 글자 수 — 서버 CategoryPlans.NAME_MAX와 같은 값 */
const NAME_MAX = 30;

type Group = CategoryGroupTree;
type Category = Group["categories"][number];

/**
 * SCR-40 항목 관리 > 분류 (04_화면설계서.md 5절, 01장 FR-CAT-01~08). 내 개인 가계부의 대분류·소분류를 고친다.
 * 바꿀 때마다 서버에 바로 저장하고 목록을 다시 받는다(건수·순서는 서버 값). 예산(FR-CAT-09)·정기 항목 탭은 해당 기능 때 붙인다.
 */
export function CategoriesView() {
  const toast = useToast();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setGroups(await api.get<Group[]>("/categories"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "분류를 불러오지 못했어요.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 처음 한 번 서버에서 받는다
    void load();
  }, [load]);

  /** 서버에 바꾸고 다시 받는다. 실패하면 오류 띠를 보이고 false */
  const run = useCallback(
    async (action: () => Promise<string | null>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const message = await action();
        await load();
        if (message) toast(message);
        return true;
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
        await load();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [load, toast],
  );

  if (!groups) {
    return (
      <div className="band">
        {error ? <Notice tone="signal">{error}</Notice> : <LoadingState />}
      </div>
    );
  }

  const group = groups.find((g) => g.id === selected) ?? groups.find((g) => g.type === "consumption") ?? groups[0];

  return (
    <div className="band">
      <p className="mb-4 text-[13px] text-mut">
        내 가계부 분류예요. 이름을 바꾸면 지난 내역·분류 규칙에도 바로 반영돼요. 바꾼 내용은 바로 저장돼요.
      </p>
      {error && (
        <Notice tone="signal" className="mb-4">
          {error}
        </Notice>
      )}
      <div className="grid gap-8 md:grid-cols-[260px_minmax(0,1fr)]">
        <GroupList groups={groups} current={group?.id} onSelect={setSelected} busy={busy} run={run} />
        {group && <GroupPanel key={group.id} group={group} groups={groups} busy={busy} run={run} onDeleted={() => setSelected(null)} />}
      </div>
    </div>
  );
}

type Run = (action: () => Promise<string | null>) => Promise<boolean>;

/** 왼쪽: 종류별 대분류 목록 + 새 대분류 */
function GroupList({
  groups,
  current,
  onSelect,
  busy,
  run,
}: {
  groups: Group[];
  current?: string;
  onSelect: (id: string) => void;
  busy: boolean;
  run: Run;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"consumption" | "saving">("consumption");
  const nameId = useId();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    let created = "";
    const ok = await run(async () => {
      created = (await api.post<{ id: string }>("/category-groups", { name: trimmed, type })).id;
      return `"${trimmed}" 대분류를 만들었어요. 소분류 "기타"도 함께 만들었어요.`;
    });
    if (ok) {
      setName("");
      onSelect(created);
    }
  }

  return (
    <div>
      {TYPES.map((t) => (
        <div key={t} className="mb-4">
          <div className="mb-1 text-[13px] text-mut">{TYPE_TITLE[t]}</div>
          {groups
            .filter((g) => g.type === t)
            .map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={g.id === current}
                onClick={() => onSelect(g.id)}
                className={cn(
                  "flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 border-b border-grey px-3 text-left hover:bg-soft",
                  g.id === current && "bg-ink font-bold text-background hover:bg-ink",
                )}
              >
                <span className="truncate">{g.name}</span>
                <span className="num shrink-0 text-[13px] opacity-60">{g.categories.length}</span>
              </button>
            ))}
        </div>
      ))}
      <form onSubmit={add} className="grid gap-2 border-t-2 border-line pt-3">
        <label htmlFor={nameId} className="text-sm font-bold">
          새 대분류
        </label>
        <Input id={nameId} value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="예: 육아" />
        <Segmented
          label="새 대분류 종류"
          value={type}
          onChange={setType}
          options={[
            ["consumption", "소비"],
            ["saving", "저축성"],
          ]}
          fill
        />
        <Button type="submit" variant="outline" disabled={busy || !name.trim()}>
          + 대분류 추가
        </Button>
      </form>
    </div>
  );
}

/** 오른쪽: 고른 대분류의 이름·순서·삭제(합치기)와 소분류 목록 */
function GroupPanel({
  group,
  groups,
  busy,
  run,
  onDeleted,
}: {
  group: Group;
  groups: Group[];
  busy: boolean;
  run: Run;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [target, setTarget] = useState("");
  const [newName, setNewName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const peers = groups.filter((g) => g.type === group.type);
  const index = peers.findIndex((g) => g.id === group.id);
  const mergeTargets = peers.filter((g) => g.id !== group.id);

  function moveGroup(direction: "up" | "down") {
    void run(async () => {
      await api.post(`/category-groups/${group.id}/move`, { direction });
      return null;
    });
  }

  async function deleteGroup() {
    const ok = await run(async () => {
      if (group.count === 0) {
        await api.del(`/category-groups/${group.id}`);
        return `"${group.name}" 대분류를 지웠어요.`;
      }
      const into = groups.find((g) => g.id === target);
      const r = await api.post<{ movedTransactions: number; createdCategories: string[] }>(
        `/category-groups/${group.id}/merge-into/${target}`,
      );
      const created = r.createdCategories.length ? ` 소분류 ${r.createdCategories.length}개를 새로 만들었어요.` : "";
      return `"${into?.name}"(으)로 합쳤어요. 내역 ${r.movedTransactions.toLocaleString("ko-KR")}건을 옮겼어요.${created}`;
    });
    if (ok) onDeleted();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const ok = await run(async () => {
      await api.post("/categories", { groupId: group.id, name: trimmed });
      return `"${trimmed}" 소분류를 추가했어요.`;
    });
    if (ok) setNewName("");
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 border-t-4 border-line pt-3">
        <NameInput
          label="대분류 이름"
          value={group.name}
          disabled={busy || group.isProtected}
          className="max-w-xs flex-1 text-lg font-bold"
          onSave={(name) =>
            run(async () => {
              await api.patch(`/category-groups/${group.id}`, { name });
              return "대분류 이름을 바꿨어요.";
            })
          }
        />
        <span className="text-[13px] text-mut">
          내역 <span className="num">{group.count.toLocaleString("ko-KR")}</span>건
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="대분류 위로" disabled={busy || index <= 0} onClick={() => moveGroup("up")}>
            <ArrowUpIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="대분류 아래로"
            disabled={busy || index >= peers.length - 1}
            onClick={() => moveGroup("down")}
          >
            <ArrowDownIcon />
          </Button>
          {!group.isProtected && (
            <Button variant="outline" disabled={busy} aria-expanded={deleting} onClick={() => setDeleting((d) => !d)}>
              대분류 삭제
            </Button>
          )}
        </div>
      </div>
      {group.isProtected && <p className="mt-1 text-[13px] text-mut">기본 대분류라 이름을 바꾸거나 지울 수 없어요. 소분류는 고칠 수 있어요.</p>}

      {deleting && (
        <div className="mt-3 grid gap-3 border-l-4 border-signal bg-soft p-3 text-sm">
          {group.count === 0 ? (
            <p className="m-0">&ldquo;{group.name}&rdquo;을(를) 지울까요? 소분류와 그 분류 규칙도 함께 지워져요.</p>
          ) : mergeTargets.length === 0 ? (
            <p className="m-0">내역이 {group.count.toLocaleString("ko-KR")}건 있는데 합칠 같은 종류의 대분류가 없어 지울 수 없어요.</p>
          ) : (
            <>
              <p className="m-0">
                내역이 <span className="num">{group.count.toLocaleString("ko-KR")}</span>건 있어요. 합칠 대분류를 고르면 소분류·내역·분류 규칙이 그리로
                옮겨지고 &ldquo;{group.name}&rdquo;은(는) 지워져요. 같은 이름 소분류가 없으면 새로 만들어요.
              </p>
              <Select value={target || undefined} onValueChange={setTarget}>
                <SelectTrigger aria-label="합칠 대분류" className="w-full bg-background sm:w-64">
                  <SelectValue placeholder="합칠 대분류" />
                </SelectTrigger>
                <SelectContent>
                  {mergeTargets.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {(group.count === 0 || mergeTargets.length > 0) && (
              <Button variant="destructive" disabled={busy || (group.count > 0 && !target)} onClick={deleteGroup}>
                {group.count === 0 ? "지우기" : "합치고 지우기"}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDeleting(false)}>
              취소
            </Button>
          </div>
        </div>
      )}

      <h3 className="mt-6 mb-1 text-sm font-bold">소분류</h3>
      <ul className="m-0 list-none p-0">
        {group.categories.map((c, i) => (
          <li key={c.id} className="border-b border-grey py-2">
            <CategoryRow
              category={c}
              type={group.type}
              first={i === 0}
              last={i === group.categories.length - 1}
              busy={busy}
              run={run}
              removing={removing === c.id}
              onRemove={() => setRemoving((r) => (r === c.id ? null : c.id))}
            />
            {removing === c.id && (
              <RemoveCategory
                category={c}
                groups={groups}
                type={group.type}
                only={group.categories.length === 1}
                busy={busy}
                run={run}
                onClose={() => setRemoving(null)}
              />
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={addCategory} className="mt-3 flex gap-2">
        <Input
          aria-label="새 소분류 이름"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={NAME_MAX}
          placeholder="새 소분류"
          className="max-w-xs"
        />
        <Button type="submit" variant="outline" disabled={busy || !newName.trim()}>
          + 추가
        </Button>
      </form>
      {group.type === "consumption" && (
        <p className="mt-2 text-[13px] text-mut">새 소분류는 변동으로 시작해요. 고정·변동을 바꾸면 그 소분류의 지난 내역도 함께 바뀌어요.</p>
      )}
    </div>
  );
}

/** 소분류 한 줄: 이름 · 구분 · 건수 · 순서 · 삭제. 좁은 화면에서는 이름 아래로 접힌다 */
function CategoryRow({
  category: c,
  type,
  first,
  last,
  busy,
  run,
  removing,
  onRemove,
}: {
  category: Category;
  type: GroupType;
  first: boolean;
  last: boolean;
  busy: boolean;
  run: Run;
  removing: boolean;
  onRemove: () => void;
}) {
  function move(direction: "up" | "down") {
    void run(async () => {
      await api.post(`/categories/${c.id}/move`, { direction });
      return null;
    });
  }

  function changeNature(nature: "fixed" | "variable") {
    void run(async () => {
      const r = await api.patch<{ affectedTransactions: number }>(`/categories/${c.id}`, { nature });
      const label = nature === "fixed" ? "고정" : "변동";
      return r.affectedTransactions > 0
        ? `"${c.name}"을(를) ${label}(으)로 바꿨어요. 지난 내역 ${r.affectedTransactions.toLocaleString("ko-KR")}건도 바꿨어요.`
        : `"${c.name}"을(를) ${label}(으)로 바꿨어요.`;
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <NameInput
        label={`${c.name} 이름`}
        value={c.name}
        disabled={busy}
        className="min-w-40 flex-1"
        onSave={(name) =>
          run(async () => {
            await api.patch(`/categories/${c.id}`, { name });
            return "소분류 이름을 바꿨어요.";
          })
        }
      />
      <div className="flex items-center gap-1">
        {type === "consumption" ? (
          <Segmented
            label={`${c.name} 구분`}
            value={c.nature as "fixed" | "variable"}
            onChange={changeNature}
            disabled={busy}
            options={[
              ["fixed", "고정"],
              ["variable", "변동"],
            ]}
          />
        ) : (
          <NatureChip nature={c.nature} />
        )}
        {c.settlement && <Badge variant="muted">정산</Badge>}
        <span className="num w-14 text-right text-[13px] text-mut">{c.count.toLocaleString("ko-KR")}건</span>
        <Button variant="ghost" size="icon" aria-label={`${c.name} 위로`} disabled={busy || first} onClick={() => move("up")}>
          <ArrowUpIcon />
        </Button>
        <Button variant="ghost" size="icon" aria-label={`${c.name} 아래로`} disabled={busy || last} onClick={() => move("down")}>
          <ArrowDownIcon />
        </Button>
        <Button variant="ghost" size="icon" aria-label={`${c.name} 삭제`} aria-expanded={removing} disabled={busy} onClick={onRemove}>
          <Trash2Icon />
        </Button>
      </div>
    </div>
  );
}

/** 소분류 삭제 확인(FR-CAT-07): 내역이 있으면 같은 종류의 다른 소분류로 옮기고 지운다 */
function RemoveCategory({
  category: c,
  groups,
  type,
  only,
  busy,
  run,
  onClose,
}: {
  category: Category;
  groups: Group[];
  type: GroupType;
  only: boolean;
  busy: boolean;
  run: Run;
  onClose: () => void;
}) {
  const [moveTo, setMoveTo] = useState("");
  // 옮길 곳: 같은 종류의 다른 소분류(다른 대분류 포함)
  const targets = groups
    .filter((g) => g.type === type)
    .map((g) => ({ ...g, categories: g.categories.filter((x) => x.id !== c.id) }))
    .filter((g) => g.categories.length > 0);

  async function remove() {
    const ok = await run(async () => {
      const r = await api.del<{ movedTransactions: number }>(
        `/categories/${c.id}${c.count > 0 ? `?moveTo=${encodeURIComponent(moveTo)}` : ""}`,
      );
      return r.movedTransactions > 0
        ? `"${c.name}"을(를) 지웠어요. 내역 ${r.movedTransactions.toLocaleString("ko-KR")}건을 옮겼어요.`
        : `"${c.name}"을(를) 지웠어요.`;
    });
    if (ok) onClose();
  }

  return (
    <div className="mt-2 grid gap-3 border-l-4 border-signal bg-soft p-3 text-sm">
      {only ? (
        <p className="m-0">대분류에 소분류가 하나는 있어야 해서 지울 수 없어요.</p>
      ) : c.count === 0 ? (
        <p className="m-0">&ldquo;{c.name}&rdquo;을(를) 지울까요? 이 소분류의 분류 규칙도 함께 지워져요.</p>
      ) : (
        <>
          <p className="m-0">
            내역 <span className="num">{c.count.toLocaleString("ko-KR")}</span>건을 옮길 곳을 골라 주세요. 옮긴 내역의 구분은 옮길 소분류의 구분으로 바뀌고,
            분류 규칙도 함께 옮겨져요.
          </p>
          <div className="max-w-md">
            <CategorySelect groups={targets} value={moveTo} onChange={setMoveTo} />
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {!only && (
          <Button variant="destructive" disabled={busy || (c.count > 0 && !moveTo)} onClick={remove}>
            {c.count > 0 ? "옮기고 지우기" : "지우기"}
          </Button>
        )}
        <Button variant="outline" onClick={onClose}>
          취소
        </Button>
      </div>
    </div>
  );
}

/**
 * 이름 칸: 칸을 벗어나거나 Enter를 누르면 저장, Esc는 되돌리기. 비우거나 저장에 실패하면(이름 중복 등) 원래 이름으로 돌아간다(CAT-3).
 */
function NameInput({
  label,
  value,
  disabled,
  className,
  onSave,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  className?: string;
  onSave: (name: string) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  // 서버 값이 바뀌면(다시 받음) 칸도 맞춘다
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }

  async function commit() {
    const next = draft.trim();
    if (!next || next === value) {
      setDraft(value);
      return;
    }
    if (!(await onSave(next))) setDraft(value);
  }

  return (
    <Input
      aria-label={label}
      value={draft}
      maxLength={NAME_MAX}
      disabled={disabled}
      className={className}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(value);
      }}
    />
  );
}
