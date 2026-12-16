import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/erp/format";
import type { MonthTotal } from "@/lib/erp/summary";
import { EmptyState } from "./kit";

const short = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${money(v / 1_000_000)}M`;
  if (a >= 1000) return `${money(v / 1000)}K`;
  return money(v);
};

/** Monthly sales bars: navy for past months, gold for the current month. */
export function MonthlySalesChart({ rows, currency }: { rows: MonthTotal[]; currency: string }) {
  if (!rows.some((row) => row.total !== 0)) return <EmptyState text="لا توجد مبيعات في الأشهر الأخيرة" />;
  const last = rows.length - 1;
  return (
    <div className="h-52 min-w-0" dir="ltr" aria-label="المبيعات الشهرية لآخر الأشهر">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
          <defs>
            <linearGradient id="bar-navy" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bar-navy-top)" />
              <stop offset="100%" stopColor="var(--bar-navy-bottom)" />
            </linearGradient>
            <linearGradient id="bar-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bar-gold-top)" />
              <stop offset="100%" stopColor="var(--bar-gold-bottom)" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fill: "var(--foreground)", fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={short} />
          <Tooltip cursor={{ fill: "var(--muted)" }} formatter={(value: number) => [money(value), `المبيعات · ${currency}`]} />
          <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={38} isAnimationActive={false}>
            {rows.map((r, i) => <Cell key={r.key} fill={i === last ? "url(#bar-gold)" : "url(#bar-navy)"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
