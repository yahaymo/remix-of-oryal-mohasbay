import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { Search, Inbox, Download, ChevronRight, ChevronLeft, ArrowDownWideNarrow, ArrowUpWideNarrow } from "lucide-react";
import { displayPage, sortDisplayRows } from "@/lib/erp/list-display";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  PERIOD_LABELS,
  periodRange,
  downloadCsv,
  toCsv,
  money,
  qty as fmtQty,
  fmtDate,
  type Period,
} from "@/lib/erp/format";
import { useRows } from "@/lib/erp/db";
import { downloadExcel } from "@/lib/erp/excel";
import { toast } from "sonner";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

type Tone = "default" | "success" | "danger" | "gold" | "info" | "warning";
const toneClass: Record<Tone, string> = {
  default: "text-foreground",
  success: "text-success",
  danger: "text-destructive",
  gold: "text-accent-foreground",
  info: "text-info",
  warning: "text-warning",
};
const toneDot: Record<Tone, string> = {
  default: "bg-primary",
  success: "bg-success",
  danger: "bg-destructive",
  gold: "bg-gold",
  info: "bg-info",
  warning: "bg-warning",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-card p-3.5 shadow-[var(--shadow-card)] sm:p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
        <span className={cn("size-2 rounded-full", toneDot[tone])} />
        {label}
      </div>
      <div className={cn("num mt-2 break-words text-right font-display text-lg font-extrabold sm:text-2xl", toneClass[tone])}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  return (
    <div
      className={cn(
        "mb-4 grid grid-cols-2 gap-2.5 sm:gap-3",
        cols === 3 && "lg:grid-cols-3",
        cols === 4 && "lg:grid-cols-4",
      )}
    >
      {children}
    </div>
  );
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 border-t", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 py-4">
          {title && <h3 className="text-base font-bold">{title}</h3>}
          {actions}
        </div>
      )}
      <div>{children}</div>
    </section>
  );
}

export function EmptyState({ text = "لا توجد بيانات بعد" }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
      <Inbox className="size-8 opacity-50" />
      {text}
    </div>
  );
}

/** Applies `?q=` from the address bar (set by the global search) to a screen's search box. */
export function useUrlSearch(apply: (q: string) => void) {
  const q = (useLocation().search as Record<string, unknown>).q;
  useEffect(() => {
    if (q !== undefined && q !== null && q !== "") apply(String(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
}

export function SearchBox({ value, onChange, placeholder = "بحث…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative min-w-0 basis-full flex-1 sm:basis-48">
      <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 bg-card pr-9" />
    </div>
  );
}

export function NativeSelect({
  value,
  onChange,
  options,
  placeholder,
  className,
  ...rest
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
  required?: boolean;
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={cn("field-select", className)}
      {...rest}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export type PeriodState = { period: Period; from: string; to: string };

export function usePeriod(initial: Period = "all") {
  const [state, setState] = useState<PeriodState>({ period: initial, from: "", to: "" });
  const range = useMemo(() => periodRange(state.period, undefined, state.from, state.to), [state]);
  return { state, setState, range };
}

export function PeriodFilter({ state, onChange }: { state: PeriodState; onChange: (s: PeriodState) => void }) {
  return (
    <>
      <NativeSelect
        aria-label="الفترة"
        className="w-auto min-w-[130px]"
        value={state.period}
        onChange={(v) => onChange({ ...state, period: v as Period })}
        options={(Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
      />
      {state.period === "custom" && (
        <>
          <Input type="date" aria-label="من تاريخ" className="h-10 w-auto bg-card" value={state.from} onChange={(e) => onChange({ ...state, from: e.target.value })} />
          <Input type="date" aria-label="إلى تاريخ" className="h-10 w-auto bg-card" value={state.to} onChange={(e) => onChange({ ...state, to: e.target.value })} />
        </>
      )}
    </>
  );
}

export function RefFilter({
  table,
  value,
  onChange,
  allLabel,
  label = "name",
}: {
  table: string;
  value: string;
  onChange: (v: string) => void;
  allLabel: string;
  label?: string;
}) {
  const q = useRows(table, { select: `id,${label}`, order: label, ascending: true });
  return (
    <NativeSelect
      aria-label={allLabel}
      className="w-auto min-w-[140px]"
      value={value}
      onChange={onChange}
      placeholder={allLabel}
      options={(q.data ?? []).map((r) => ({ value: r.id, label: r[label] }))}
    />
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="no-print mb-3 flex flex-wrap items-center gap-2">{children}</div>;
}

const badgeTones: Record<string, string> = {
  default: "bg-secondary text-secondary-foreground",
  success: "bg-success-soft text-success",
  danger: "bg-destructive-soft text-destructive",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
  gold: "bg-gold-soft text-accent-foreground",
};

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: keyof typeof badgeTones }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold", badgeTones[tone])}>
      {children}
    </span>
  );
}

// ---------- Data list (Excel-style grid on every screen size) ----------

export type Column<T> = {
  key: string;
  label: string;
  type?: "text" | "money" | "qty" | "date";
  render?: (row: T) => ReactNode;
  csv?: (row: T) => string | number;
  ref?: Map<string, string>;
  /** Shown as the first, sticky column. */
  primary?: boolean;
  /** Kept for compatibility; the grid shows every column and scrolls sideways on phones. */
  hideOnMobile?: boolean;
  tone?: (row: T) => "success" | "danger" | undefined;
};

function cellValue<T extends Record<string, any>>(c: Column<T>, row: T): ReactNode {
  if (c.render) return c.render(row);
  const v = row[c.key];
  if (c.ref) return c.ref.get(v) ?? "—";
  if (c.type === "money") return money(v);
  if (c.type === "qty") return fmtQty(v);
  if (c.type === "date") return fmtDate(v);
  return v === null || v === undefined || v === "" ? "—" : String(v);
}

function csvValue<T extends Record<string, any>>(c: Column<T>, row: T): string | number {
  if (c.csv) return c.csv(row);
  const v = row[c.key];
  if (c.ref) return c.ref.get(v) ?? "";
  if (c.type === "money" || c.type === "qty") return Number(v ?? 0);
  if (c.type === "date") return fmtDate(v);
  if (c.render) {
    const r = c.render(row);
    return typeof r === "string" || typeof r === "number" ? r : String(v ?? "");
  }
  return v ?? "";
}

const gridTh = "border border-border bg-muted px-2 py-1.5 text-center text-[11px] font-semibold whitespace-nowrap text-muted-foreground sm:text-xs";
const gridTd = "border border-border px-2 py-1 align-middle sm:py-1.5";

export function DataList<T extends Record<string, any>>({
  columns,
  rows,
  actions,
  empty,
  loading,
  footer,
  exportName,
  paginate = true,
}: {
  columns: Column<T>[];
  rows: T[];
  actions?: (row: T) => ReactNode;
  empty?: string;
  loading?: boolean;
  footer?: ReactNode;
  exportName?: string;
  paginate?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState("");
  const [ascending, setAscending] = useState(true);
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const ordered = primary ? [primary, ...columns.filter((c) => c !== primary)] : columns;
  const pageSize = 20;
  const numeric = (c: Column<T>) => c.type === "money" || c.type === "qty";
  const sortable = columns.filter((c) => !c.render && !c.ref);
  const selected = columns.find((c) => c.key === sortKey);
  const sorted = useMemo(() => sortDisplayRows(rows, sortKey, selected ? numeric(selected) : false, ascending), [rows, sortKey, selected, ascending]);
  const pagination = displayPage(sorted, page, paginate ? pageSize : Math.max(1, rows.length));
  const visibleRows = pagination.rows;

  if (loading) return <div role="status" className="py-10 text-center text-sm text-muted-foreground">جارٍ تحميل البيانات…</div>;

  return (
    <div>
      {rows.length > 0 && (exportName || rows.length > 20) && (
        <div className="no-print mb-3 flex flex-wrap items-center gap-2">
          <span className="mr-0 text-xs text-muted-foreground">{fmtQty(rows.length)} سجل</span>
          {rows.length > 20 && <>
            <NativeSelect aria-label="ترتيب السجلات" className="h-9 w-auto max-w-full" value={sortKey} placeholder="الترتيب الأصلي" options={sortable.map((c) => ({ value: c.key, label: c.label }))} onChange={(key) => { setSortKey(key); setPage(0); }} />
            {sortKey && <Button variant="outline" size="icon" className="size-9" title={ascending ? "ترتيب تنازلي" : "ترتيب تصاعدي"} aria-label={ascending ? "ترتيب تنازلي" : "ترتيب تصاعدي"} onClick={() => { setAscending(!ascending); setPage(0); }}>{ascending ? <ArrowDownWideNarrow /> : <ArrowUpWideNarrow />}</Button>}
          </>}
          {exportName && <div className="mr-auto">
          <Button
            variant="default"
            size="sm"
            onClick={() => void downloadExcel(exportName, columns.map((c) => c.label), sorted.map((r) => columns.map((c) => csvValue(c, r)))).catch(() => toast.error("تعذّر تصدير ملف Excel"))}
          >
            <Download /> تصدير Excel
          </Button>
          </div>}
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState text={empty} />
      ) : (
        <>
          {/* Spreadsheet grid (same on phone and desktop): grid lines, sticky header + first column, row numbers */}
          <div className="max-h-[72vh] overflow-auto rounded-md border border-border bg-card shadow-[var(--shadow-card)]">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead className="sticky top-0 z-20">
                <tr>
                  <th className={cn(gridTh, "w-8 px-1")}>م</th>
                  {ordered.map((c, ci) => (
                    <th key={c.key} className={cn(gridTh, ci === 0 && "sticky right-0 z-30 text-right")}>
                      {c.label}
                    </th>
                  ))}
                  {actions && <th className={cn(gridTh, "w-px")} />}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, i) => (
                  <tr key={row.id ?? i} className="odd:bg-card even:bg-muted/40 hover:bg-accent/40">
                    <td className={cn(gridTd, "num px-1 text-center text-muted-foreground")}>{pagination.current * pageSize + i + 1}</td>
                    {ordered.map((c, ci) => (
                      <td
                        key={c.key}
                        className={cn(
                          gridTd,
                          ci === 0 && "sticky right-0 z-10 min-w-[7.5rem] max-w-[10rem] bg-inherit font-semibold sm:max-w-[16rem]",
                          ci === 0 ? "whitespace-normal break-words" : "whitespace-nowrap",
                          numeric(c) && "num text-left",
                          c.tone?.(row) === "success" && "text-success",
                          c.tone?.(row) === "danger" && "font-semibold text-destructive",
                        )}
                      >
                        {cellValue(c, row)}
                        {ci === 0 && row.__pending && <div className="mt-1"><Badge tone={row.__pending === "failed" ? "danger" : "warning"}>{row.__pending === "failed" ? "لم تُقبل المزامنة" : "معلّق للمزامنة"}</Badge></div>}
                      </td>
                    ))}
                    {actions && (
                      <td className={cn(gridTd, "px-1 py-0.5")}>
                        <div className="flex justify-end gap-0.5">{actions(row)}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {footer && (
                <tfoot className="sticky bottom-0 z-20">
                  <tr className="font-bold">
                    <td colSpan={ordered.length + 1 + (actions ? 1 : 0)} className={cn(gridTd, "bg-accent whitespace-normal")}>
                      {footer}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {pagination.pages > 1 && <nav aria-label="صفحات السجلات" className="no-print mt-3 flex items-center justify-between gap-2 border-t pt-3">
            <Button variant="outline" size="icon" title="الصفحة السابقة" aria-label="الصفحة السابقة" disabled={pagination.current === 0} onClick={() => setPage(pagination.current - 1)}><ChevronRight /></Button>
            <span className="text-xs text-muted-foreground">{pagination.current + 1} / {pagination.pages} · {pagination.current * 20 + 1}–{Math.min((pagination.current + 1) * 20, rows.length)} من {rows.length}</span>
            <Button variant="outline" size="icon" title="الصفحة التالية" aria-label="الصفحة التالية" disabled={pagination.current + 1 === pagination.pages} onClick={() => setPage(pagination.current + 1)}><ChevronLeft /></Button>
          </nav>}
        </>
      )}
    </div>
  );
}

export function Money({ value, className }: { value: unknown; className?: string }) {
  return <span className={cn("num", className)}>{money(value)}</span>;
}
