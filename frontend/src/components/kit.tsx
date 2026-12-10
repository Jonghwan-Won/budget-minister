// 화면 공용 조각 — 스위스 시간표 스타일 (04_화면설계서.md 7절)
import type { Nature } from "@/api/types";
import { NATURE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";

export function KpiRow({ items, cols = 5 }: { items: { label: string; value: string; tone?: "red" | "ink" }[]; cols?: number }) {
  return (
    <div
      className="mb-6 grid grid-cols-2 border-t-4 border-line md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
      style={{ "--cols": cols } as React.CSSProperties}
    >
      {items.map((it) => (
        <div key={it.label} className="py-3 pr-3">
          <span className="text-[13px] text-mut">{it.label}</span>
          <b className={cn("num block text-[clamp(20px,3vw,34px)] leading-tight", it.tone === "red" && "text-signal")}>{it.value}</b>
        </div>
      ))}
    </div>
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

export function NatureChip({ nature }: { nature: Nature }) {
  const style: Record<Nature, string> = {
    saving: "bg-ink text-background border-ink",
    fixed: "border-fixed bg-fixed/35",
    variable: "border-signal text-signal",
    income: "border-grey text-mut",
  };
  return (
    <span className={cn("inline-block border-2 px-[7px] py-px text-xs font-bold whitespace-nowrap", style[nature])}>
      {NATURE_LABEL[nature]}
    </span>
  );
}

export function MemberBadge({ name, primary }: { name: string; primary?: boolean }) {
  return (
    <span
      className={cn(
        "inline-block border-2 border-line px-1.5 py-0.5 text-center text-xs font-bold",
        primary && "bg-ink text-background",
      )}
    >
      {name}
    </span>
  );
}

/** 가로 막대 목록 (TOP 10 등) */
export function BarList({ rows, color = "var(--red)", format }: { rows: { label: string; amount: number }[]; color?: string; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[7.5em_minmax(0,1fr)_5.5em] items-center gap-2.5 py-1 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-3.5 bg-soft">
            <i className="block h-full" style={{ width: `${(r.amount / max) * 100}%`, background: color }} />
          </span>
          <span className="num text-right">{format(r.amount)}</span>
        </div>
      ))}
    </div>
  );
}

export function Meter({ ratio }: { ratio: number }) {
  return (
    <div className="mt-1 h-2 bg-soft">
      <i className="block h-full bg-signal" style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }} />
    </div>
  );
}

/** 개인 화면에서 "그룹에 반영"된 내역 표시 */
export function SharedMark({ shared }: { shared: boolean }) {
  if (!shared) return <span className="text-[11px] text-mut">개인</span>;
  return <span className="border border-grey px-1 text-[11px] text-mut">그룹</span>;
}
