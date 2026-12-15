// 가짜 API. 백엔드(06_API_명세.md)와 같은 응답 형태를 돌려준다.
// 여기서 하는 집계는 원래 백엔드 일이다(화면 컴포넌트는 계산하지 않는다). 백엔드 연결 시 이 파일을 fetch 호출로 바꾼다.
// 가계부 범위(scope): "me" = 내(철수) 개인 가계부, "group" = 그룹 "우리집"에 공유된 구성원 내역을 그룹 분류로 바꿔 합산(02장 9.5).
import type {
  CategoryGroup,
  CategoryMapRow,
  ImportBatch,
  ImportPreviewRow,
  Kpi,
  LedgerScope,
  Me,
  Member,
  MonthlyReport,
  Nature,
  RecurringItem,
  RecurringRow,
  Rule,
  SavedView,
  Transaction,
  YearlyReport,
} from "@/api/types";
import {
  BUDGET_OVERRIDES,
  BUDGET_VERSIONS,
  GROUP,
  GROUPS,
  MANUAL_MAP,
  ME,
  MEMBERS,
  MEMOS,
  PERSONAL_EXTRA,
  PERSONAL_LEDGERS,
  RECURRING_ITEMS,
  SAVED_VIEWS,
  TODAY,
  USERS,
  memberOfUser,
  personalBudgets,
  type UserId,
} from "./seed";
import { type MockTx, TRANSACTIONS } from "./transactions";

const UNMAPPED = { id: "unmapped", name: "미분류", groupName: "미분류" };

const sum = (list: Transaction[], f: (t: Transaction) => boolean) => list.filter(f).reduce((a, t) => a + t.amount, 0);
const ymOf = (date: string) => date.slice(0, 7);
const prevMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthDiff = (from: string, to: string) => {
  const [a, b] = from.split("-").map(Number);
  const [c, d] = to.split("-").map(Number);
  return (c - a) * 12 + (d - b);
};

function kpiOf(list: Transaction[]): Kpi {
  const income = sum(list, (t) => t.kind === "income");
  const saving = sum(list, (t) => t.nature === "saving");
  const fixed = sum(list, (t) => t.nature === "fixed");
  const variable = sum(list, (t) => t.nature === "variable");
  return {
    income,
    saving,
    fixed,
    variable,
    balance: income - saving - fixed - variable,
    kept: income - fixed - variable,
    savingRate: income ? saving / income : 0,
    consumptionRate: income ? (fixed + variable) / income : 0,
  };
}

// ---------- 계정 · 그룹 ----------

const withMe = (m: Omit<Member, "isMe">): Member => ({ ...m, isMe: m.userId === ME });

export function getMe(): Me {
  const u = ME === USERS.cs.id ? USERS.cs : USERS.yh;
  const me = memberOfUser(ME);
  return {
    user: { id: u.id, name: u.name, email: u.email },
    ledger: PERSONAL_LEDGERS[ME],
    group: { id: GROUP.id, name: GROUP.name, monthlySavingGoal: GROUP.monthlySavingGoal, myRole: me.role, members: MEMBERS.map(withMe) },
    invitations: [],
  };
}

/** 그룹 구성원(나간 사람 포함). 개인 가계부에는 사람 필터가 없다 */
export function getMembers(): Member[] {
  return MEMBERS.map(withMe);
}

// ---------- 분류: 개인 분류 · 그룹 분류 · 연결 ----------

/** 그 사람 개인 가계부의 분류 체계 = 기본 분류 + 개인 추가 소분류 */
function personalGroups(owner: UserId) {
  return GROUPS.map((g) => ({
    ...g,
    categories: [...g.categories, ...PERSONAL_EXTRA[owner].filter(([gn]) => gn === g.name).map(([, c, n]) => [c, n] as [string, Nature])],
  }));
}

/** 개인 소분류 → 그룹 소분류. 직접 고른 연결 → 이름이 같으면 자동 → 없으면 null(미분류) */
function groupCategoryOf(owner: UserId, groupName: string, name: string): { groupName: string; name: string } | null {
  const manual = MANUAL_MAP.find(([u, from]) => u === owner && from === `${groupName}/${name}`);
  if (manual) {
    const [g, c] = manual[2].split("/");
    return { groupName: g, name: c };
  }
  const same = GROUPS.find((g) => g.name === groupName)?.categories.some(([c]) => c === name);
  return same ? { groupName, name } : null;
}

const groupsOf = (scope: LedgerScope) => (scope === "me" ? personalGroups(ME) : GROUPS);

// ---------- 내역 범위 ----------

function toView(t: MockTx, scope: LedgerScope): Transaction {
  const mine = t.ownerId === ME;
  const personal = t.category ? { id: `${t.category.groupName}/${t.category.name}`, ...t.category } : null;
  let category = personal;
  if (scope === "group" && t.category) {
    const g = groupCategoryOf(t.ownerId, t.category.groupName, t.category.name);
    category = g ? { id: `${g.groupName}/${g.name}`, ...g } : UNMAPPED;
  }
  return {
    id: t.id,
    memberId: scope === "group" ? memberOfUser(t.ownerId).id : null,
    mine,
    sharedToGroup: t.sharedGroupId === GROUP.id,
    personalCategory: mine ? personal : null,
    date: t.date,
    time: t.time,
    kind: t.kind,
    nature: t.nature,
    category,
    excludeReason: t.excludeReason,
    description: t.description,
    amount: t.amount,
    discount: t.discount,
    paymentMethod: t.paymentMethod,
    source: t.source,
  };
}

/** 그 범위에서 집계에 쓰는 내역(숨김 제외). 그룹은 공유된 것 + 합산 포함 구성원만 */
function scopeTx(scope: LedgerScope): Transaction[] {
  const included = new Set(MEMBERS.filter((m) => m.included).map((m) => m.userId));
  return TRANSACTIONS.filter(
    (t) => t.kind !== "hidden" && (scope === "me" ? t.ownerId === ME : t.sharedGroupId === GROUP.id && included.has(t.ownerId)),
  ).map((t) => toView(t, scope));
}

const byMember = (memberId: string | null) => (t: Transaction) => !memberId || t.memberId === memberId;

/** 내역이 있는 달 (최신순) */
export function getPeriods(scope: LedgerScope): string[] {
  return [...new Set(scopeTx(scope).map((t) => ymOf(t.date)))].sort().reverse();
}

function budgetOf(scope: LedgerScope, group: string, ym: string): { amount: number; source: "base" | "version" | "override" } {
  const override = scope === "group" ? BUDGET_OVERRIDES[group]?.[ym] : undefined;
  if (override !== undefined) return { amount: override, source: "override" };
  const all = scope === "me" ? personalBudgets() : BUDGET_VERSIONS;
  const versions = (all[group] ?? []).filter((v) => v.from === null || v.from <= ym);
  const latest = versions.sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "")).at(-1);
  if (!latest) return { amount: 0, source: "base" };
  return { amount: latest.amount, source: latest.from ? "version" : "base" };
}

const goalOf = (scope: LedgerScope) => (scope === "me" ? PERSONAL_LEDGERS[ME].monthlySavingGoal : GROUP.monthlySavingGoal);

// ---------- 정기 항목 ----------

/** 개인: 내 항목 전부. 그룹: 활성 구성원의 "그룹에 보이기" 항목(읽기 전용) */
function scopeItems(scope: LedgerScope) {
  const active = new Set(MEMBERS.filter((m) => !m.leftAt).map((m) => m.userId));
  return RECURRING_ITEMS.filter((it) => (scope === "me" ? it.ownerId === ME : it.shared && active.has(it.ownerId)));
}

export function getRecurringItems(scope: LedgerScope): RecurringItem[] {
  return scopeItems(scope).map(({ ownerId, ...it }) => ({
    ...it,
    memberId: scope === "group" ? memberOfUser(ownerId).id : null,
    mine: ownerId === ME,
  }));
}

function recurringFor(scope: LedgerScope, ym: string): MonthlyReport["recurring"] {
  // 상태는 각자 개인 내역으로 계산(공유 여부와 무관)
  const monthTx = TRANSACTIONS.filter((t) => t.kind !== "hidden" && ymOf(t.date) === ym);
  const used = new Set<string>();
  const [y, m] = ym.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const todayYm = TODAY.slice(0, 7);
  const todayDay = Number(TODAY.slice(8));

  const items: RecurringRow[] = scopeItems(scope)
    .filter((it) => it.isActive && it.startMonth <= ym && (!it.endMonth || ym <= it.endMonth))
    .sort((a, b) => a.dayOfMonth - b.dayOfMonth || b.expectedAmount - a.expectedAmount)
    .map((it) => {
      const due = Math.min(it.dayOfMonth, lastDay);
      const candidates = monthTx.filter(
        (t) =>
          !used.has(t.id) &&
          t.ownerId === it.ownerId &&
          t.kind === "expense" &&
          t.amount > 0 &&
          it.keywords.some((k) => t.description.includes(k)),
      );
      const score = (t: MockTx) =>
        Math.abs(t.amount - it.expectedAmount) / it.expectedAmount + Math.abs(Number(t.date.slice(8)) - due) / 31;
      const hit = candidates.sort((a, b) => score(a) - score(b))[0];
      if (hit) used.add(hit.id);
      const installment = it.totalInstallments
        ? { current: monthDiff(it.startMonth, ym) + 1, total: it.totalInstallments, last: ym === it.endMonth }
        : null;
      let status: RecurringRow["status"];
      if (hit) {
        const diff = Math.abs(hit.amount - it.expectedAmount);
        status = diff <= Math.max(it.expectedAmount * 0.05, 1_000) ? "paid" : "amount_diff";
      } else if (ym < todayYm || (ym === todayYm && todayDay > due + 3)) status = "missed";
      else status = "pending";
      return {
        itemId: it.id,
        name: it.name,
        memberId: scope === "group" ? memberOfUser(it.ownerId).id : null,
        mine: it.ownerId === ME,
        nature: it.nature,
        dayOfMonth: due,
        installment,
        expectedAmount: it.expectedAmount,
        actualAmount: hit?.amount ?? null,
        status,
      };
    });

  const paid = items.reduce((a, i) => a + (i.actualAmount ?? 0), 0);
  const expected = items.reduce((a, i) => a + i.expectedAmount, 0);
  // 정기 항목으로 등록할 수 있는 건 내 내역뿐 → 내 고정·저축성 내역 중 연결 안 된 것
  const unregistered = monthTx
    .filter((t) => t.ownerId === ME && (scope === "me" || t.sharedGroupId === GROUP.id))
    .filter((t) => (t.nature === "fixed" || t.nature === "saving") && !used.has(t.id))
    .map((t) => ({ transactionId: t.id, description: t.description, amount: t.amount, nature: t.nature! }));
  return {
    summary: { expected, paid, remaining: items.filter((i) => i.status === "pending").reduce((a, i) => a + i.expectedAmount, 0) },
    items,
    unregistered,
  };
}

// ---------- 집계 ----------

export function getMonthlyReport(scope: LedgerScope, ym: string, memberId: string | null): MonthlyReport {
  const who = scope === "group" ? memberId : null;
  const all = scopeTx(scope);
  const L = all.filter((t) => ymOf(t.date) === ym && byMember(who)(t));
  const P = all.filter((t) => ymOf(t.date) === prevMonth(ym) && byMember(who)(t));
  const kpi = kpiOf(L);
  const goal = goalOf(scope);

  // 무지출 기준일 = min(오늘, 보는 사람의 마지막 내역 날짜)
  const lastDate = all.filter(byMember(who)).reduce((max, t) => (t.date > max ? t.date : max), "");
  const cutoff = lastDate < TODAY ? lastDate : TODAY;
  const [y, m] = ym.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const calendar = Array.from({ length: days }, (_, i) => {
    const date = `${ym}-${String(i + 1).padStart(2, "0")}`;
    const variable = sum(L, (t) => t.date === date && t.nature === "variable");
    const future = date > cutoff;
    return { date, variable, future, noSpend: !future && variable <= 0 };
  });

  // 예산 비교는 그 가계부의 소비 대분류만("미분류"는 빠짐)
  const budgets = groupsOf(scope)
    .filter((g) => g.type === "consumption")
    .map((g) => {
      const spent = sum(L, (t) => t.kind === "expense" && t.category?.groupName === g.name);
      const prevSpent = sum(P, (t) => t.kind === "expense" && t.category?.groupName === g.name);
      const b = budgetOf(scope, g.name, ym);
      return { groupId: g.name, name: g.name, spent, budget: b.amount, budgetSource: b.source, remaining: b.amount - spent, prevSpent };
    })
    .filter((r) => r.spent || r.budget || r.prevSpent)
    .sort((a, b) => b.spent - a.spent);

  const recurring = recurringFor(scope, ym);
  if (who) recurring.items = recurring.items.filter((i) => i.memberId === who);

  return {
    month: ym,
    kpi: { ...kpi, noSpendDays: calendar.filter((c) => c.noSpend).length, goal, goalMet: kpi.kept >= goal },
    calendar,
    budgets,
    recurring,
    memo: MEMOS[scope][ym] ?? "",
  };
}

export function getYearlyReport(scope: LedgerScope, year: number): YearlyReport {
  const T = scopeTx(scope).filter((t) => t.date.startsWith(String(year)));
  const goal = goalOf(scope);
  const months = Array.from({ length: 12 }, (_, i) => {
    const L = T.filter((t) => Number(t.date.slice(5, 7)) === i + 1);
    const k = kpiOf(L);
    return { month: i + 1, hasData: L.length > 0, income: k.income, saving: k.saving, fixed: k.fixed, variable: k.variable, kept: k.kept };
  });
  const active = months.filter((m) => m.hasData);
  const withIncome = active.filter((m) => m.income > 0);
  const totals = kpiOf(T);
  const avgKept = withIncome.length ? withIncome.reduce((a, m) => a + m.kept, 0) / withIncome.length : 0;

  const cols = active.map((m) => m.month);
  const row = (label: string, level: "head" | "group", f: (t: Transaction) => boolean) => {
    const values: Record<number, number> = {};
    for (const c of cols) values[c] = sum(T, (t) => Number(t.date.slice(5, 7)) === c && f(t));
    const total = Object.values(values).reduce((a, b) => a + b, 0);
    return { label, level, values, total, avg: cols.length ? total / cols.length : 0 };
  };
  const groupNames = [...groupsOf(scope).filter((g) => g.type === "consumption").map((g) => g.name), ...(scope === "group" ? [UNMAPPED.groupName] : [])];
  const table = [
    row("수입", "head", (t) => t.kind === "income"),
    row("저축성지출", "head", (t) => t.nature === "saving"),
    row("소비성지출", "head", (t) => t.nature === "fixed" || t.nature === "variable"),
    ...groupNames.map((g) => row(g, "group", (t) => t.kind === "expense" && t.category?.groupName === g)).filter((r) => r.total !== 0),
  ];

  const consumption = T.filter((t) => t.nature === "fixed" || t.nature === "variable");
  const groupBy = (key: (t: Transaction) => string) => {
    const map = new Map<string, number>();
    for (const t of consumption) map.set(key(t), (map.get(key(t)) ?? 0) + t.amount);
    return [...map.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
  };
  const memberName = (id: string | null) => MEMBERS.find((m) => m.id === id)?.displayName ?? "";

  const monthsLeft = 12 - active.length;
  return {
    year,
    goal,
    totals,
    headline: { avgConsumption: active.length ? (totals.fixed + totals.variable) / active.length : 0, avgKept },
    goalHit: { hit: withIncome.filter((m) => m.kept >= goal).length, of: withIncome.length },
    months,
    table,
    topSubcategories: groupBy((t) => t.category!.name).slice(0, 10),
    byPaymentMethod: groupBy((t) => (scope === "group" ? `${t.paymentMethod} · ${memberName(t.memberId)}` : t.paymentMethod)).slice(0, 8),
    byMember:
      scope === "group"
        ? MEMBERS.filter((m) => m.included).map((m) => ({ memberId: m.id, amount: sum(consumption, (t) => t.memberId === m.id) }))
        : [],
    projection: {
      monthsLeft,
      yearEnd: totals.kept + avgKept * Math.max(0, monthsLeft),
      plus1y: avgKept * 12,
      plus3y: avgKept * 36,
      plus5y: avgKept * 60,
      goal1y: goal * 12,
    },
  };
}

// ---------- 내역 ----------

export function getSavedViews(): SavedView[] {
  return SAVED_VIEWS;
}

export function listTransactions(params: { scope: LedgerScope; month: string; memberId: string | null; q: string; viewId: string }) {
  const view = SAVED_VIEWS.find((v) => v.id === params.viewId) ?? SAVED_VIEWS[0];
  const q = params.q.trim();
  const who = params.scope === "group" ? params.memberId : null;
  const matchesView = (t: Transaction) =>
    (!view.nature || t.nature === view.nature) &&
    (!view.filters || view.filters.some(([g, c]) => t.category?.groupName === g && (c === "*" || t.category?.name === c)));
  const items = scopeTx(params.scope)
    .filter(
      (t) =>
        ymOf(t.date) === params.month &&
        byMember(who)(t) &&
        matchesView(t) &&
        (!q || `${t.description}${t.category?.groupName ?? ""}${t.category?.name ?? ""}${t.paymentMethod}`.includes(q)),
    )
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const k = kpiOf(items);
  return {
    items,
    summary: {
      income: k.income,
      consumption: k.fixed + k.variable,
      saving: k.saving,
      view: view.id ? { count: items.length, total: sum(items, (t) => t.kind !== "transfer") } : null,
    },
  };
}

/** 그룹 화면 위 안내용: 내 내역 중 연결 안 된 분류로 공유된 건수 */
export function getUnmappedSummary(): { categories: number; transactions: number } {
  const rows = getCategoryMap().filter((r) => r.groupCategoryId === null);
  const keys = new Set(rows.map((r) => r.personalCategoryId));
  const transactions = TRANSACTIONS.filter(
    (t) => t.ownerId === ME && t.sharedGroupId === GROUP.id && t.category && keys.has(`${t.category.groupName}/${t.category.name}`),
  ).length;
  return { categories: rows.length, transactions };
}

// ---------- 항목 관리 ----------

export function getCategoryGroups(scope: LedgerScope): CategoryGroup[] {
  const ym = TODAY.slice(0, 7);
  const tx = scopeTx(scope);
  return groupsOf(scope).map((g) => {
    const categories = g.categories.map(([name, nature]) => ({
      id: `${g.name}/${name}`,
      name,
      nature,
      count: tx.filter((t) => t.category?.groupName === g.name && t.category.name === name).length,
    }));
    return {
      id: g.name,
      name: g.name,
      type: g.type,
      isProtected: !!g.protected,
      budget: g.type === "consumption" ? budgetOf(scope, g.name, ym).amount : null,
      budgetHistory: (scope === "me" ? personalBudgets() : BUDGET_VERSIONS)[g.name] ?? [],
      categories,
      count: categories.reduce((a, c) => a + c.count, 0),
    };
  });
}

/** 내 분류 연결(SCR-62): 내 개인 소분류마다 연결된 그룹 소분류 */
export function getCategoryMap(): CategoryMapRow[] {
  return personalGroups(ME).flatMap((g) =>
    g.categories.map(([name]) => {
      const target = groupCategoryOf(ME, g.name, name);
      const manual = MANUAL_MAP.some(([u, from]) => u === ME && from === `${g.name}/${name}`);
      return {
        personalCategoryId: `${g.name}/${name}`,
        personalGroupName: g.name,
        personalCategoryName: name,
        groupCategoryId: target ? `${target.groupName}/${target.name}` : null,
        autoMatched: !!target && !manual,
      };
    }),
  );
}

/** 그룹 소분류 목록(분류 연결 select용) */
export function getGroupCategoryOptions(): { id: string; label: string }[] {
  return GROUPS.flatMap((g) => g.categories.map(([c]) => ({ id: `${g.name}/${c}`, label: `${g.name} › ${c}` })));
}

// ---------- 가져오기 (항상 내 개인 가계부) ----------

export function getImportHistory(): ImportBatch[] {
  return [
    { id: "b2", fileName: "뱅크샐러드_2026-12-09.xlsx", importedAt: "2026-12-09 08:41", added: 9, hidden: 1, updated: 0, skipped: 74 },
    { id: "b1", fileName: "뱅크샐러드_2026-12-08.xlsx", importedAt: "2026-12-08 22:15", added: 13, hidden: 3, updated: 2, skipped: 81 },
  ];
}

const RULE_SEED: [string, string, string, Rule["matchType"]?][] = [
  ["대출", "주거비", "주담대 원리금"],
  ["DB손", "의료비", "보험료"],
  ["보험", "의료비", "보험료"],
  ["적금", "저축성지출", "예/적금"],
  ["청약", "저축성지출", "주택청약"],
  ["관리비", "주거비", "관리비"],
  ["도시가스", "주거비", "가스비"],
  ["SKT", "통신비", "핸드폰"],
  ["KT", "통신비", "핸드폰", "equals"],
  ["넷플릭스", "문화생활비", "OTT"],
  ["배달의민족", "식비", "외식/배달"],
  ["이마트", "식비", "시장/마트"],
  ["쿠팡", "생활용품비", "기타 생활용품"],
  ["스타벅스", "식비", "커피숍"],
  ["메가커피", "식비", "커피숍"],
  ["CU ", "식비", "간식", "prefix"],
  ["카카오T", "유류교통비", "택시"],
];

export function getRules(): Rule[] {
  const natureOf = (g: string, c: string) => GROUPS.find((x) => x.name === g)?.categories.find(([n]) => n === c)?.[1] ?? "variable";
  return [
    { id: "u1", keyword: "수제버거집", matchType: "contains", groupName: "식비", categoryName: "외식/배달", nature: "variable", isDefault: false },
    ...RULE_SEED.map(([kw, g, c, mt], i) => ({
      id: `d${i}`,
      keyword: kw,
      matchType: mt ?? ("contains" as const),
      groupName: g,
      categoryName: c,
      nature: natureOf(g, c),
      isDefault: true,
    })),
  ];
}

/** 08_테스트시나리오.md 픽스처 A(첫 파일 16행)를 철수 파일로 본 판정 결과 — 화면 확인용 */
export function getImportPreviewSample(): ImportPreviewRow[] {
  const R = (
    i: number,
    status: ImportPreviewRow["status"],
    dt: string,
    desc: string,
    pay: string,
    type: string,
    cat: string,
    raw: number,
    result: [string | null, string | null, ImportPreviewRow["result"]["nature"], string, string | null],
    existingDescription?: string,
  ): ImportPreviewRow => ({
    index: i,
    status,
    selected: status === "new" || status === "changed" || status === "suspect",
    date: `2026-12-${dt.slice(0, 2)}`,
    time: `${dt.slice(3)}:00`,
    description: desc,
    paymentMethod: pay,
    raw: { type, cat, raw },
    result: { groupName: result[0], categoryName: result[1], nature: result[2], reason: result[3], excludeReason: result[4] },
    existingDescription,
  });
  const c = "현대카드";
  const a = "KB 입출금통장";
  return [
    R(0, "new", "01 08:00", "삼성화재대출", a, "이체", "대출", -1_850_000, ["주거비", "주담대 원리금", "fixed", "규칙 “대출”", null]),
    R(1, "new", "01 12:31", "동네 식당", c, "지출", "식사", -12_000, ["식비", "외식/배달", "variable", "뱅샐 분류", null]),
    R(2, "new", "02 08:41", "스타벅스", c, "지출", "카페/간식", -6_300, ["식비", "커피숍", "variable", "규칙 “스타벅스”", null]),
    R(3, "excluded", "02 20:10", "영희 생활비", a, "이체", "이체", 500_000, [null, null, null, "", "들어온 이체"]),
    R(4, "new", "03 19:12", "쿠팡", c, "지출", "미분류", -38_900, ["생활용품비", "기타 생활용품", "variable", "규칙 “쿠팡”", null]),
    R(5, "excluded", "03 19:20", "현대카드 결제대금", a, "이체", "카드대금", -1_243_000, [null, null, null, "", "카드대금(이중 집계)"]),
    R(6, "excluded", "04 02:11", "예금이자", a, "수입", "금융수입", 0, [null, null, null, "", "0원"]),
    R(7, "new", "05 08:00", "아파트관리비", a, "이체", "미분류", -231_000, ["주거비", "관리비", "fixed", "규칙 “관리비”", null]),
    R(8, "new", "05 20:03", "배달의민족", c, "지출", "식사", -27_500, ["식비", "외식/배달", "variable", "규칙 “배달의민족”", null]),
    R(9, "new", "06 14:22", "메가커피", c, "지출", "카페/간식", -3_200, ["식비", "커피숍", "variable", "규칙 “메가커피”", null]),
    R(10, "new", "06 14:22", "메가커피", c, "지출", "카페/간식", -3_200, ["식비", "커피숍", "variable", "규칙 “메가커피”", null]),
    R(11, "new", "07 11:02", "CGV", c, "지출", "문화/여가", -26_000, ["문화생활비", "여가", "variable", "뱅샐 분류", null]),
    R(12, "new", "07 18:28", "적금14001(5)", a, "이체", "저축", -500_000, ["저축성지출", "예/적금", "saving", "규칙 “적금”", null]),
    R(13, "new", "07 19:49", "DB손05712", a, "이체", "미분류", -37_000, ["의료비", "보험료", "fixed", "규칙 “DB손”", null]),
    R(14, "new", "08 09:12", "쿠팡", c, "지출", "미분류", 12_900, ["생활용품비", "기타 생활용품", "variable", "환불·취소", null]),
    R(15, "suspect", "08 11:56", "수제버거집 (점심)", c, "지출", "식사", -18_400, ["식비", "외식/배달", "variable", "규칙 “수제버거집”", null], "수제버거집"),
    R(16, "changed", "08 15:40", "스타벅스", c, "지출", "카페/간식", -5_800, ["식비", "커피숍", "variable", "규칙 “스타벅스”", null]),
    R(17, "duplicate", "08 18:02", "카카오T", c, "지출", "교통", -12_400, ["유류교통비", "택시", "variable", "규칙 “카카오T”", null]),
  ];
}
