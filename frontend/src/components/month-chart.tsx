// 연간 화면 월별 막대 그래프(데모·실제 화면 공용). 그리기만 한다(값은 서버 계산).

export interface MonthBar {
  month: number;
  hasData: boolean;
  income: number;
  saving: number;
  fixed: number;
  variable: number;
}

export function ChartLegend({ color, label }: { color: string; label: string }) {
  return (
    <span>
      <i className="mr-1.5 inline-block size-3 align-[-1px]" style={{ background: color }} />
      {label}
    </span>
  );
}

/** 월별 수입 막대 + [고정·변동·저축성] 누적 막대 */
export function MonthChart({ months }: { months: MonthBar[] }) {
  const W = 1000;
  const H = 300;
  const pl = 46;
  const pb = 24;
  const pt = 12;
  const cw = (W - pl - 6) / 12;
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.saving + m.fixed + m.variable)));
  const y = (v: number) => pt + (1 - v / max) * (H - pt - pb);
  const bw = Math.max(4, cw / 3.2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mb-8 h-[300px] w-full" role="img" aria-label="월별 수입과 저축성·고정·변동 지출 막대 그래프">
      {[0, 1, 2, 3, 4].map((k) => {
        const v = (max * k) / 4;
        return (
          <g key={k}>
            <line x1={pl} x2={W} y1={y(v)} y2={y(v)} stroke="var(--grey)" strokeWidth={0.6} />
            <text x={pl - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--mut)">
              {Math.round(v / 10000)}만
            </text>
          </g>
        );
      })}
      {months.map((m, i) => {
        const cx = pl + cw * i + cw / 2;
        let base = 0;
        return (
          <g key={m.month}>
            {m.hasData && (
              <>
                <rect x={cx - bw - 1} y={y(Math.max(0, m.income))} width={bw} height={y(0) - y(Math.max(0, m.income))} fill="var(--grey)" />
                {(
                  [
                    [m.fixed, "var(--fix)"],
                    [m.variable, "var(--red)"],
                    [m.saving, "var(--ink)"],
                  ] as const
                ).map(([v, c]) => {
                  const r = v > 0 ? <rect key={c} x={cx + 1} y={y(base + v)} width={bw} height={y(base) - y(base + v)} fill={c} /> : null;
                  base += Math.max(0, v);
                  return r;
                })}
              </>
            )}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--mut)">
              {m.month}월
            </text>
          </g>
        );
      })}
      <line x1={pl} x2={W} y1={y(0)} y2={y(0)} stroke="var(--ink)" strokeWidth={1.5} />
    </svg>
  );
}
