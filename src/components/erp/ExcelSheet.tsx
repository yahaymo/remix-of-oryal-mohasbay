import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { money, qty, sum, toNum } from "@/lib/erp/format";
import { downloadExcel } from "@/lib/erp/excel";
import { toast } from "sonner";
import type { Row } from "@/lib/erp/db";

export type SheetCol = {
  key: string;
  label: string;
  type?: "text" | "money" | "qty";
  /** Show a column total in the last row. */
  total?: boolean;
  tone?: (r: Row) => "danger" | "success" | undefined;
};

function cell(c: SheetCol, v: unknown): string {
  if (c.type === "money") return money(v);
  if (c.type === "qty") return qty(v);
  return v == null || v === "" ? "—" : String(v);
}

/** Spreadsheet-style statement: grid lines, sticky header + name column, totals row, Excel export. */
export function ExcelSheet({ title, rows, columns, loading }: { title: string; rows: Row[]; columns: SheetCol[]; loading?: boolean }) {
  const [search, setSearch] = useState("");
  const [first, ...rest] = columns;
  const shown = useMemo(
    () => (search ? rows.filter((r) => columns.some((c) => String(r[c.key] ?? "").includes(search))) : rows),
    [rows, search, columns],
  );
  const totals = Object.fromEntries(columns.filter((c) => c.total).map((c) => [c.key, sum(shown, (r) => r[c.key])]));

  const exportIt = () =>
    downloadExcel(
      title,
        ["م", ...columns.map((c) => c.label)],
        [
          ...shown.map((r, i) => [i + 1, ...columns.map((c) => (c.type && c.type !== "text" ? toNum(r[c.key]) : String(r[c.key] ?? "")))]),
          ["", "الإجمالي", ...rest.map((c) => (c.total ? totals[c.key] ?? 0 : ""))],
        ],
    ).catch(() => toast.error("تعذّر تصدير ملف Excel"));

  const th = "border border-border bg-muted px-2 py-1.5 text-center font-semibold whitespace-nowrap";
  const td = "border border-border px-2 py-1 whitespace-nowrap";

  return (
    <div>
      <div className="no-print mb-2 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث…" className="h-9 pr-8" />
        </div>
        <Button variant="outline" size="sm" onClick={exportIt} disabled={!shown.length}>
          <Download /> Excel
        </Button>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-md border border-border bg-card">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className={cn(th, "w-8")}>م</th>
              <th className={cn(th, "sticky right-0 z-30 text-right")}>{first?.label}</th>
              {rest.map((c) => <th key={c.key} className={th}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length + 1} className="py-8 text-center text-muted-foreground">جارٍ التحميل…</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={columns.length + 1} className="py-8 text-center text-muted-foreground">لا توجد بيانات</td></tr>
            ) : (
              shown.map((r, i) => (
                <tr key={String(r.id ?? i)} className="odd:bg-card even:bg-muted/40">
                  <td className={cn(td, "text-center text-muted-foreground num")}>{i + 1}</td>
                  <td className={cn(td, "sticky right-0 z-10 max-w-[9rem] truncate bg-inherit font-medium")} title={String(first ? r[first.key] ?? "" : "")}>
                    {first ? cell(first, r[first.key]) : ""}
                  </td>
                  {rest.map((c) => {
                    const tone = c.tone?.(r);
                    return (
                      <td key={c.key} className={cn(td, c.type && c.type !== "text" ? "num text-left" : "", tone === "danger" && "text-destructive font-semibold", tone === "success" && "text-success")}>
                        {cell(c, r[c.key])}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
          {shown.length > 0 && (
            <tfoot className="sticky bottom-0 z-20">
              <tr className="font-bold">
                <td className={cn(td, "bg-accent")} />
                <td className={cn(td, "sticky right-0 z-30 bg-accent")}>الإجمالي ({shown.length})</td>
                {rest.map((c) => (
                  <td key={c.key} className={cn(td, "bg-accent num text-left")}>{c.total ? cell(c, totals[c.key]) : ""}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
