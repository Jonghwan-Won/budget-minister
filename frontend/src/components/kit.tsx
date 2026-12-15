// 화면 공용 조각 — 스위스 시간표 스타일 (04_화면설계서.md 7절)
import type { IncomeSource, Nature, RecurringRow, RecurringStatus } from "@/api/types";
import { Clip } from "@/components/clip";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { NATURE_LABEL, RECURRING_LABEL } from "@/lib/labels";
import { m1, man, pct, won } from "@/lib/money";
import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

type BadgeProps = VariantProps<typeof badgeVariants>;

export function KpiRow({ items, cols = 5 }: { items: { label: string; value: string; tone?: "red" | "ink" }[]; cols?: number }) {
  return (
    <div
      className="mb-6 grid grid-cols-2 border-t-4 border-line md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
      style={{ "--cols": cols } as React.CSSProperties}
    >
      {items.map((it) => (
        // 모바일 2칸에서 개수가 홀수면 마지막 칸이 비지 않게 두 칸 폭으로
        <div key={it.label} className="py-3 pr-3 max-md:[&:last-child:nth-child(odd)]:col-span-2">
          <span className="text-[13px] text-mut">{it.label}</span>
          <b className={cn("num block text-[clamp(20px,3vw,34px)] leading-tight", it.tone === "red" && "text-signal")}>{it.value}</b>
        </div>
      ))}
    </div>
  );
}

/**
 * 한 달 요약: 큰 숫자 세 개가 "수입 = 지출 + 모은 돈"이 되게 하고, 각 숫자 아래에 구성(고정·변동 / 저축성·잔액)을 둔다.
 * 지출은 소비성 지출(고정 + 변동). 저축성은 쓴 돈이 아니라 모은 돈 쪽. 값은 모두 서버 계산, 여기서는 표시만.
 * 수입 아래에는 출처(소분류)별 합계, 정산이 있으면 실수입·실제 부담 줄을 덧붙이고, goal을 주면 모은 돈 옆에 목표 달성 여부를 보인다.
 */
export function KpiSummary({
  k,
  incomeSources = [],
  goal,
}: {
  k: {
    income: number;
    consumption: number;
    fixed: number;
    variable: number;
    saving: number;
    kept: number;
    balance: number;
    settlement: number;
    realIncome: number;
    realConsumption: number;
  };
  incomeSources?: IncomeSource[];
  goal?: { amount: number; met: boolean };
}) {
  const hasSettlement = k.settlement > 0;
  return (
    <div className="mb-6 grid border-t-4 border-line sm:grid-cols-3">
      <KpiCell label="수입" value={won(k.income)}>
        {incomeSources.map((s) => (
          <KpiPart key={s.label} label={s.settlement ? `${s.label} (정산)` : s.label} value={won(s.amount)} />
        ))}
        {hasSettlement && <KpiPart label="실수입 (정산·분담 제외)" value={won(k.realIncome)} strong />}
      </KpiCell>
      <KpiCell label="지출" value={won(k.consumption)} tone="red">
        <KpiPart label="고정지출" value={won(k.fixed)} />
        <KpiPart label="변동지출" value={won(k.variable)} tone="red" />
        {hasSettlement && <KpiPart label="실제 부담 (정산·분담 제외)" value={won(k.realConsumption)} strong />}
      </KpiCell>
      <KpiCell
        // 모은 돈이 음수면 "적자"로 바꿔 부르고 빼기 기호를 붙인다(색만으로 구분하지 않게)
        label={k.kept < 0 ? "적자" : "모은 돈"}
        value={k.kept < 0 ? `−${won(-k.kept)}` : won(k.kept)}
        tone={k.kept < 0 ? "red" : undefined}
        badge={
          goal && (
            <span className="text-[13px]">
              목표 {man(goal.amount)} <b className={goal.met ? "" : "text-signal"}>{goal.met ? "달성" : "미달"}</b>
            </span>
          )
        }
      >
        <KpiPart label="저축성지출" value={won(k.saving)} />
        <KpiPart label="잔액" value={k.balance < 0 ? `−${won(-k.balance)}` : won(k.balance)} tone={k.balance < 0 ? "red" : undefined} />
      </KpiCell>
    </div>
  );
}

function KpiCell({
  label,
  value,
  tone,
  badge,
  children,
}: {
  label: string;
  value: string;
  tone?: "red";
  badge?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-b border-grey py-3 sm:border-b-0 sm:pr-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <b className="text-base font-bold text-ink">{label}</b>
        {badge}
      </div>
      <b className={cn("num block text-[clamp(24px,3.4vw,38px)] leading-tight", tone === "red" && "text-signal")}>{value}</b>
      {children && <div className="mt-2 grid gap-0.5 border-t border-grey pt-2">{children}</div>}
    </div>
  );
}

function KpiPart({ label, value, tone, strong }: { label: string; value: string; tone?: "red"; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 text-sm", strong && "mt-1 border-t border-dashed border-grey pt-1")}>
      <Clip className="text-mut">{label}</Clip>
      <b className={cn("num", tone === "red" && "text-signal")}>{value}</b>
    </div>
  );
}

/**
 * 달력 한 칸의 금액(월간 지출 달력·내역 달력 공용). +입금은 파랑, −지출(저축성·고정·변동)은 그날 변동지출이 있으면 빨강.
 * 값은 서버 결산(calendar)의 그날 합계 그대로.
 */
export function DayAmounts({ income, expense, variable, noSpend }: { income: number; expense: number; variable: number; noSpend: boolean }) {
  return (
    <span className="mt-auto grid w-full justify-items-end text-[10px] leading-tight sm:text-[11px]">
      {income !== 0 && <small className="num max-w-full truncate text-blue">+{short(income)}</small>}
      {expense > 0 && <small className={cn("num max-w-full truncate", variable > 0 && "text-signal")}>−{short(expense)}</small>}
      {income === 0 && expense <= 0 && noSpend && <small className="font-bold">무지출</small>}
    </span>
  );
}

/** 달력 칸용 짧은 금액: 1만 원 이상은 "12만", 그보다 작으면 원 단위 그대로("3,200") — "0만"으로 보이지 않게 */
function short(n: number): string {
  return Math.abs(n) >= 10_000 ? `${m1(n)}만` : won(n);
}

/** 달력 보는 법 — 표시(같은 너비 칸) + 설명을 2칸 격자로 줄 맞춰 늘어놓는다 */
export function CalendarLegend() {
  const items: [React.ReactNode, string][] = [
    [<b key="i" className="num text-blue">+</b>, "입금"],
    [<b key="e" className="num text-ink">−</b>, "지출 (저축성·고정·변동)"],
    [<b key="v" className="num text-signal">−</b>, "변동지출 있는 날"],
    [<span key="n" className="size-3 outline-2 -outline-offset-2 outline-ink" />, "무지출"],
  ];
  return (
    <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] text-mut">
      {items.map(([mark, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className="grid size-4 shrink-0 place-items-center">{mark}</span>
          {label}
        </li>
      ))}
    </ul>
  );
}

/**
 * 지출의 전월 대비 차이(서버 값). 지출 입장에서 읽히게: 더 썼으면 ▲ 빨강, 덜 썼으면 ▼ 파랑, 같으면 "같음".
 * words면 "65,932 더 씀 / 덜 씀"(팝업 문장용), 아니면 "▲ 65,932"(표 칸용 — 범례는 표 아래에 한 번).
 */
export function DiffAmount({ diff, words = false }: { diff: number; words?: boolean }) {
  if (diff === 0) return <b>같음</b>;
  const more = diff > 0;
  return (
    <b className={cn("num", more ? "text-signal" : "text-blue")}>
      {words ? (
        <>
          {won(Math.abs(diff))} {more ? "더 씀" : "덜 씀"}
        </>
      ) : (
        <>
          {more ? "▲" : "▼"} {won(Math.abs(diff))}
        </>
      )}
    </b>
  );
}

export function SectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <h3 className="section-title">
      {children}
      {note && <span className="ml-2 text-[13px] font-normal text-mut">{note}</span>}
    </h3>
  );
}

const NATURE_BADGE = {
  saving: "solid",
  fixed: "fixed",
  variable: "signal",
  income: "muted",
} as const satisfies Record<Nature, BadgeProps["variant"]>;

/** 구분 칩: 저축성(검정) · 고정(분홍) · 변동(빨강) · 수입(회색) */
export function NatureChip({ nature }: { nature: Nature }) {
  return <Badge variant={NATURE_BADGE[nature]}>{NATURE_LABEL[nature]}</Badge>;
}

/** 사람 배지: 그룹 화면에서 누구 내역인지. 내 것(primary)은 검정 채움 */
export function MemberBadge({ name, primary }: { name: string; primary?: boolean }) {
  return (
    <Badge variant={primary ? "solid" : "outline"} className="px-1.5 py-0.5">
      {name}
    </Badge>
  );
}

/** 가로 막대 목록 (TOP 10 등) */
export function BarList({ rows, color = "var(--red)", format }: { rows: { label: string; amount: number }[]; color?: string; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[7.5em_minmax(0,1fr)_5.5em] items-center gap-2.5 py-1 text-sm">
          <Clip>{r.label}</Clip>
          <span className="h-3.5 bg-soft">
            <i className="block h-full" style={{ width: `${(r.amount / max) * 100}%`, background: color }} />
          </span>
          <span className="num text-right">{format(r.amount)}</span>
        </div>
      ))}
    </div>
  );
}

/** 진행 막대(예산 대비 등). 100% 안이면 검정, 넘으면 빨강 — 빨강은 "넘었다"는 뜻으로만 쓴다 */
export function Meter({ ratio }: { ratio: number }) {
  return (
    <div className="mt-1 h-2 bg-soft">
      <i className={cn("block h-full", ratio > 1 ? "bg-signal" : "bg-ink")} style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }} />
    </div>
  );
}

/** 남은 예산 칸: 예산이 없으면 "–", 남았으면 금액, 넘었으면 빨간 배지 "N 초과" */
export function BudgetLeft({ budget, remaining }: { budget: number; remaining: number }) {
  if (!budget) return <span className="num">–</span>;
  if (remaining >= 0) return <span className="num">{won(remaining)}</span>;
  return (
    <Badge variant="alert">
      <span className="num">{won(-remaining)}</span> 초과
    </Badge>
  );
}

/** 모은 돈 짧은 표시(문장·보조 줄용): 음수면 "적자 −N" */
export function KeptText({ kept, format = man }: { kept: number; format?: (n: number) => string }) {
  if (kept < 0)
    return (
      <span>
        적자 <b className="num text-signal">−{format(-kept)}</b>
      </span>
    );
  return (
    <span>
      모은 돈 <b className="num">{format(kept)}</b>
    </span>
  );
}

/** 연간 헤드라인 문장. 평균 모은 돈이 음수면 적자 문장으로 바꾼다("−86만원씩 모았어요"가 되지 않게) */
export function yearHeadline(avgConsumption: number, avgKept: number): string {
  if (avgKept < 0) return `한 달에 평균 ${man(avgConsumption)} 쓰고, 평균 ${man(-avgKept)}씩 적자가 났어요.`;
  return `한 달에 평균 ${man(avgConsumption)} 쓰고 ${man(avgKept)}씩 모았어요.`;
}

/** 월간 집계 기간 문구: 달력의 지난 날(future 아님)로 정한다. 예) "12월 1~15일 집계(오늘까지)" */
export function monthPeriod(month: string, calendar: { date: string; future: boolean }[]): string {
  const m = Number(month.slice(5));
  const done = calendar.filter((c) => !c.future);
  if (done.length === 0) return `${m}월 · 아직 집계 전`;
  if (done.length === calendar.length) return `${m}월 전체 집계`;
  return `${m}월 1~${Number(done[done.length - 1].date.slice(8))}일 집계(오늘까지)`;
}

/** 연간 집계 기간 문구: 내역이 있는 달의 처음~끝. 예) "1~12월 집계" */
export function yearPeriod(months: { month: number; hasData: boolean }[]): string {
  const has = months.filter((m) => m.hasData).map((m) => m.month);
  if (has.length === 0) return "아직 집계 전";
  return has.length === 1 ? `${has[0]}월만 집계` : `${has[0]}~${has[has.length - 1]}월 집계`;
}

/**
 * 비율 줄: 집계 기간 + 수입 대비 저축·소비(서버 값). 수입이 없으면 비율 대신 안내,
 * 쓴 돈이 수입의 1.5배를 넘으면(월초·일부 기간만 가져온 경우 등) 왜 크게 나오는지 한 줄 덧붙인다.
 * children에는 같은 줄에 둘 다른 값(무지출 N일 등)을 넣는다.
 */
export function RateLine({
  period,
  income,
  savingRate,
  consumptionRate,
  digits = 0,
  note,
  className,
  children,
}: {
  period: string;
  income: number;
  savingRate: number;
  consumptionRate: number;
  digits?: number;
  /** 비율 기준 설명(정산 제외 등) */
  note?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const hasIncome = income > 0;
  return (
    <div className={cn("flex flex-wrap gap-x-5 gap-y-1.5 border-t border-grey pt-2.5 text-sm", className)}>
      <span className="text-mut">{period}</span>
      {hasIncome ? (
        <>
          <span>
            수입 대비 저축 <b className="num">{pct(savingRate, digits)}</b>
          </span>
          <span>
            수입 대비 소비 <b className="num">{pct(consumptionRate, digits)}</b>
          </span>
        </>
      ) : (
        <span className="text-mut">수입이 아직 없어 비율은 계산하지 않았어요</span>
      )}
      {children}
      {hasIncome && note && <span className="text-mut">{note}</span>}
      {hasIncome && consumptionRate > 1.5 && (
        <span className="w-full text-[13px] text-mut">급여가 아직 안 들어왔거나 일부 기간만 가져왔다면 비율이 크게 나올 수 있어요.</span>
      )}
    </div>
  );
}

/*
 * 목록 줄 칸 규칙(UI_GUIDE "목록의 칩은 고정 칸"): 칩·배지를 글 흐름 안에 넣지 않고 같은 폭의 칸에 둬서
 * 위아래 줄의 칩이 한 줄로 서게 한다. 보조 정보(분류·회차·차액)는 이름·금액 아래 작은 글씨로.
 */

/**
 * 내역 한 줄의 칸: [시간] [사람] 내용 [구분] 금액. 좁은 화면에서는 시간 칸을 뺀다.
 * member = 그룹 화면(사람 배지 칸 있음). Tailwind가 클래스를 찾을 수 있게 문자열을 통째로 둔다.
 */
export function ledgerRowCols(member = false): string {
  return member
    ? "grid-cols-[3.2em_minmax(0,1fr)_3.6em_7.2em] sm:grid-cols-[3.6em_3.2em_minmax(0,1fr)_3.6em_7.2em]"
    : "grid-cols-[minmax(0,1fr)_3.6em_7.2em] sm:grid-cols-[3.6em_minmax(0,1fr)_3.6em_7.2em]";
}

const RECURRING_BADGE = {
  paid: "solid",
  amount_diff: "signal",
  missed: "alert",
  pending: "outline",
  skipped: "muted",
} as const satisfies Record<RecurringStatus, BadgeProps["variant"]>;

/**
 * 정기 항목 이번 달 상태 칩. 모두 같은 폭이라 목록에서 왼쪽 끝도 맞는다.
 * 출금됨 검정 채움 · 금액 다름 빨간 테두리 · 미출금 빨강 채움(위험) · 예정 테두리 · 건너뜀 회색
 */
export function RecurringStatusChip({ status }: { status: RecurringStatus }) {
  return (
    <Badge variant={RECURRING_BADGE[status]} className="w-[5.4em]">
      {RECURRING_LABEL[status]}
    </Badge>
  );
}

/**
 * 고정지출 출금 확인 한 줄: 출금일 [사람] 이름(아래: 회차) [구분] 금액(아래: 예상과 차이) [상태].
 * 좁은 화면에서는 상태 칩을 금액 아래로 내린다(그 칸도 폭 고정 — 줄마다 칩 위치가 같게). memberName이 있으면 그룹 화면(사람 칸 있음).
 */
export function RecurringLine({ row, memberName }: { row: RecurringRow; memberName?: string }) {
  const amount = row.actualAmount ?? row.expectedAmount;
  const diff = row.status === "amount_diff" && row.actualAmount !== null ? row.actualAmount - row.expectedAmount : 0;
  const member = memberName !== undefined;
  return (
    <li
      className={cn(
        "grid items-center gap-x-2.5 border-b border-grey py-2 text-sm",
        member
          ? "grid-cols-[2.6em_3.2em_minmax(0,1fr)_3.6em_7.2em] sm:grid-cols-[2.6em_3.2em_minmax(0,1fr)_3.6em_6.6em_5.4em]"
          : "grid-cols-[2.6em_minmax(0,1fr)_3.6em_7.2em] sm:grid-cols-[2.6em_minmax(0,1fr)_3.6em_6.6em_5.4em]",
      )}
    >
      <span className="num text-mut">{row.dayOfMonth}일</span>
      {member && <MemberBadge name={memberName} primary={row.mine} />}
      <span className="min-w-0">
        <span className="block">{row.name}</span>
        {row.installment && (
          <small className="block text-xs text-mut">
            {row.installment.last ? "마지막 회차" : `${row.installment.current}/${row.installment.total}회`}
          </small>
        )}
      </span>
      <span className="flex justify-end">
        <NatureChip nature={row.nature} />
      </span>
      <span className="grid justify-items-end gap-1 sm:contents">
        <span className="num text-right">
          {won(amount)}
          {diff !== 0 && (
            <small className="block text-[11px] text-signal">
              예상보다 {diff > 0 ? "▲" : "▼"} {won(Math.abs(diff))}
            </small>
          )}
        </span>
        <span className="flex justify-end">
          <RecurringStatusChip status={row.status} />
        </span>
      </span>
    </li>
  );
}
