// API 응답 형태 (06_API_명세.md). 백엔드가 생기면 OpenAPI 생성 타입(schema.d.ts)으로 대체한다.

export type Nature = "income" | "saving" | "fixed" | "variable";
export type TxKind = "income" | "expense" | "transfer" | "hidden";
export type GroupType = "income" | "saving" | "consumption";

/** 가계부 범위: 내 개인 가계부 / 지금 활성 그룹 (06장 "가계부 범위") */
export type LedgerScope = "me" | "group";

/** 그룹 구성원 (ledger_member) */
export interface Member {
  id: string;
  userId: string;
  displayName: string; // 호칭
  color: string;
  role: "owner" | "member";
  included: boolean; // 그룹 합산 포함(그룹장 설정)
  shareByDefault: boolean;
  leftAt: string | null;
  isMe: boolean;
}

export interface Me {
  user: { id: string; name: string; email: string };
  ledger: { id: string; name: string; monthlySavingGoal: number };
  group: { id: string; name: string; monthlySavingGoal: number; myRole: "owner" | "member"; members: Member[] } | null;
  invitations: { id: string; groupName: string; invitedBy: string }[];
}

/** 분류 연결: 내 소분류 → 그룹 소분류 (category_map) */
export interface CategoryMapRow {
  personalCategoryId: string;
  personalGroupName: string;
  personalCategoryName: string;
  groupCategoryId: string | null; // null = 미분류
  autoMatched: boolean; // 이름이 같아 자동 연결됨
}

export interface Category {
  id: string;
  name: string;
  nature: Nature;
  count: number;
}

export interface CategoryGroup {
  id: string;
  name: string;
  type: GroupType;
  isProtected: boolean;
  budget: number | null;
  budgetHistory: { from: string | null; amount: number }[];
  categories: Category[];
  count: number;
}

export interface Transaction {
  id: string;
  memberId: string | null; // 그룹 화면에서만 채움
  mine: boolean; // 내 내역인지(아니면 읽기 전용)
  sharedToGroup: boolean; // 그룹에 반영
  personalCategory: { id: string; name: string; groupName: string } | null; // 내 내역일 때 내 분류
  date: string; // YYYY-MM-DD
  time: string; // HH:mm:ss
  kind: TxKind;
  nature: Nature | null;
  category: { id: string; name: string; groupName: string } | null;
  excludeReason: string | null;
  description: string;
  amount: number; // 원, 환불은 음수
  discount: number;
  paymentMethod: string;
  source: "manual" | "import";
}

export interface Kpi {
  income: number;
  saving: number;
  fixed: number;
  variable: number;
  balance: number;
  kept: number;
  savingRate: number;
  consumptionRate: number;
}

export type RecurringStatus = "paid" | "amount_diff" | "pending" | "missed" | "skipped";

export interface RecurringRow {
  itemId: string;
  name: string;
  memberId: string | null; // 그룹 화면에서만
  mine: boolean;
  nature: "fixed" | "saving";
  dayOfMonth: number;
  installment: { current: number; total: number; last: boolean } | null;
  expectedAmount: number;
  actualAmount: number | null;
  status: RecurringStatus;
}

export interface MonthlyReport {
  month: string; // YYYY-MM
  kpi: Kpi & { noSpendDays: number; goal: number; goalMet: boolean };
  calendar: { date: string; variable: number; noSpend: boolean; future: boolean }[];
  budgets: {
    groupId: string;
    name: string;
    spent: number;
    budget: number;
    budgetSource: "base" | "version" | "override";
    remaining: number;
    prevSpent: number;
  }[];
  recurring: {
    summary: { expected: number; paid: number; remaining: number };
    items: RecurringRow[];
    unregistered: { transactionId: string; description: string; amount: number; nature: Nature }[];
  };
  memo: string;
}

export interface YearlyReport {
  year: number;
  goal: number;
  totals: Kpi;
  headline: { avgConsumption: number; avgKept: number };
  goalHit: { hit: number; of: number };
  months: { month: number; hasData: boolean; income: number; saving: number; fixed: number; variable: number; kept: number }[];
  table: { label: string; level: "head" | "group"; values: Record<number, number>; total: number; avg: number }[];
  topSubcategories: { label: string; amount: number }[];
  byPaymentMethod: { label: string; amount: number }[];
  byMember: { memberId: string; amount: number }[]; // 그룹 화면에서만(개인이면 빈 배열)
  projection: { monthsLeft: number; yearEnd: number; plus1y: number; plus3y: number; plus5y: number; goal1y: number };
}

export interface SavedView {
  id: string;
  name: string;
  nature?: Nature;
  filters?: [string, string][]; // [대분류, 소분류 | "*"]
}

export interface RecurringItem {
  id: string;
  name: string;
  memberId: string | null; // 그룹 화면에서만
  mine: boolean;
  shared: boolean; // 그룹에 보이기
  groupName: string;
  categoryName: string;
  nature: "fixed" | "saving";
  expectedAmount: number;
  cycle: "monthly" | "every_n_months" | "yearly";
  dayOfMonth: number;
  keywords: string[];
  startMonth: string;
  endMonth: string | null;
  totalInstallments: number | null;
  isActive: boolean;
}

export type ImportStatus = "new" | "changed" | "suspect" | "excluded" | "duplicate";

export interface ImportPreviewRow {
  index: number;
  status: ImportStatus;
  selected: boolean;
  date: string;
  time: string;
  description: string;
  paymentMethod: string;
  raw: { type: string; cat: string; raw: number };
  result: { groupName: string | null; categoryName: string | null; nature: Nature | null; reason: string; excludeReason: string | null };
  existingDescription?: string;
}

export interface ImportBatch {
  id: string;
  fileName: string;
  importedAt: string;
  added: number;
  hidden: number;
  updated: number;
  skipped: number;
}

export interface Rule {
  id: string;
  keyword: string;
  matchType: "contains" | "equals" | "prefix";
  groupName: string;
  categoryName: string;
  nature: Nature;
  isDefault: boolean;
}

// ---------------------------------------------------------------------------
// 실제 백엔드 응답 (지금 구현된 것만). 위 타입 일부는 아직 /demo 목업 전용이다.

/** GET /transactions 항목 — 개인 가계부 */
export interface LedgerItem {
  id: string;
  mine: boolean;
  date: string;
  time: string;
  kind: TxKind;
  nature: Nature | null;
  category: { id: string; name: string; groupId: string; groupName: string } | null;
  excludeReason: string | null;
  description: string;
  amount: number;
  discount: number;
  paymentMethod: string;
  memo: string;
  source: "manual" | "import" | "seed";
}

export interface MonthList {
  summary: {
    income: number;
    consumption: number;
    saving: number;
    fixed: number;
    variable: number;
    balance: number;
    kept: number;
    settlement: number;
    realIncome: number;
    realConsumption: number;
    incomeSources: IncomeSource[];
  };
  items: LedgerItem[];
}

/** POST /imports/preview 행 (06장 2.8) */
export interface ImportJudgedRow {
  index: number;
  status: ImportStatus;
  selected: boolean;
  selectable: boolean;
  raw: { type: string; cat: string; raw: number };
  date: string;
  time: string;
  description: string;
  paymentMethod: string;
  result: {
    kind: TxKind;
    categoryId: string | null;
    groupName: string | null;
    categoryName: string | null;
    nature: Nature | null;
    amount: number;
    reason: string;
    excludeReason: string | null;
    pairTransactionId: string | null;
  };
  existing: { id: string; description: string; bkCategory: string } | null;
}

export interface ImportPreview {
  basis: string;
  counts: Record<ImportStatus, number> & { needsReview: number };
  rows: ImportJudgedRow[];
}

export interface ImportDecision {
  index: number;
  selected: boolean;
  override?: { categoryId: string; nature?: Nature } | { asTransfer: true };
}

export interface ImportApplyResult {
  batchId: string;
  added: number;
  hidden: number;
  updated: number;
  skipped: number;
}

export interface ImportBatchRecord extends ImportBatch {
  status: "applied" | "undone";
}

/** GET /categories — 내 분류 체계(화면 순서) */
export interface CategoryGroupTree {
  id: string;
  name: string;
  type: GroupType;
  /** 수입·저축성지출: 이름 변경·삭제 불가 */
  isProtected: boolean;
  /** 소분류 내역 수 합 */
  count: number;
  categories: { id: string; name: string; nature: Nature; settlement: boolean; count: number }[];
}

// ---------- 실제 집계 API (/reports/*, 개인 가계부만 — 예산·정기 항목·메모는 해당 기능 때 추가) ----------

export interface ReportKpi {
  income: number;
  saving: number;
  fixed: number;
  variable: number;
  consumption: number;
  balance: number;
  kept: number;
  /** 수입 중 정산 성격(더치페이 정산·분담금·계좌 환불) — 실수입·실제 부담 소비에서 뺀다 */
  settlement: number;
  realIncome: number;
  realConsumption: number;
  savingRate: number;
  consumptionRate: number;
}

/** 수입 소분류(출처)별 합계. settlement = 정산 성격(실수입에서 뺌) */
export interface IncomeSource {
  label: string;
  amount: number;
  settlement: boolean;
}

/** GET /reports/monthly?month=YYYY-MM */
export interface ReportMonthly {
  month: string;
  kpi: { totals: ReportKpi; noSpendDays: number; goal: number; goalMet: boolean };
  /** 수입 소분류(출처)별 합계, 큰 순 */
  incomeSources: IncomeSource[];
  /** income = 그날 수입, expense = 그날 지출(저축성+고정+변동), variable = 무지출 판정용 변동지출 */
  calendar: { date: string; income: number; expense: number; variable: number; noSpend: boolean; future: boolean }[];
  /** 소비 대분류별 지출(고정+변동)과 전월 같은 대분류 지출, diff = spent − prevSpent */
  groups: { name: string; spent: number; prevSpent: number; diff: number }[];
}

/** GET /reports/yearly?year=YYYY */
export interface ReportYearly {
  year: number;
  goal: number;
  totals: ReportKpi;
  headline: { avgConsumption: number; avgKept: number };
  goalHit: { hit: number; of: number };
  months: { month: number; hasData: boolean; income: number; saving: number; fixed: number; variable: number; kept: number }[];
  table: { label: string; level: "head" | "sub" | "group"; values: Record<string, number>; total: number; avg: number }[];
  /** 수입 소분류(출처)별 합계, 금액 큰 순 */
  incomeSources: IncomeSource[];
  topSubcategories: { label: string; amount: number }[];
  byPaymentMethod: { label: string; amount: number }[];
  projection: { monthsLeft: number; yearEnd: number; plus1y: number; plus3y: number; plus5y: number; goal1y: number };
}
