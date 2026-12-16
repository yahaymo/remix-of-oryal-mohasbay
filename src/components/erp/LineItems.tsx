import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRows, type Row } from "@/lib/erp/db";
import { money, toNum } from "@/lib/erp/format";
import { NativeSelect } from "./kit";
import type { UnitChoice } from "@/lib/erp/packs";

/** unit_label/unit_factor: set only when the line is typed in a unit other than the item's main one. */
export type Line = { key: string; item_id: string; qty: string; price: string; unit_label?: string; unit_factor?: number };

const unitKey = (u: { label: string; factor: number }) => `${u.factor}|${u.label}`;

export const newLine = (): Line => ({ key: crypto.randomUUID(), item_id: "", qty: "1", price: "" });

export function linesTotal(lines: Line[]): number {
  return lines.reduce((a, l) => a + toNum(l.qty) * toNum(l.price), 0);
}

export function LineItems({
  lines,
  onChange,
  table,
  select,
  format,
  defaultPrice,
  itemLabel,
  filter,
  unitsFor,
}: {
  unitsFor?: (item: Row) => UnitChoice[];
  lines: Line[];
  onChange: (lines: Line[]) => void;
  table: string;
  select: string;
  format: (r: Row) => string;
  defaultPrice: (r: Row) => number;
  itemLabel: string;
  filter?: (r: Row) => boolean;
}) {
  const items = useRows(table, { select, order: "name", ascending: true }).data ?? [];
  const map = new Map(items.map((i) => [i.id, i]));
  const options = items.filter((i) => (filter ? filter(i) : true)).map((i) => ({ value: i.id, label: format(i) }));

  function update(key: string, patch: Partial<Line>) {
    onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[1fr_90px_110px_110px_36px] gap-2 px-1 text-xs font-semibold text-muted-foreground sm:grid">
        <span>{itemLabel}</span>
        <span>الكمية</span>
        <span>السعر</span>
        <span>الإجمالي</span>
        <span />
      </div>
      {lines.map((l, i) => (
        <div key={l.key} className="grid grid-cols-[1fr_1fr_36px] items-center gap-2 rounded-lg border bg-muted/40 p-2 sm:grid-cols-[1fr_90px_110px_110px_36px] sm:border-0 sm:bg-transparent sm:p-0">
          <div className="col-span-3 space-y-1 sm:col-span-1">
            <NativeSelect
              aria-label={`${itemLabel} ${i + 1}`}
              value={l.item_id}
              placeholder={`اختر ${itemLabel}`}
              options={options}
              onChange={(v) => {
                const it = map.get(v);
                update(l.key, { item_id: v, unit_label: undefined, unit_factor: undefined, price: it && !toNum(l.price) ? String(defaultPrice(it) || "") : l.price });
              }}
            />
            {unitsFor && map.get(l.item_id) && (() => {
              const choices = unitsFor(map.get(l.item_id)!);
              if (l.unit_label && l.unit_factor && !choices.some((c) => c.label === l.unit_label && c.factor === l.unit_factor)) choices.push({ label: l.unit_label, factor: l.unit_factor });
              if (choices.length < 2) return null;
              const main = choices.find((c) => c.main);
              const current = l.unit_label && l.unit_factor ? unitKey({ label: l.unit_label, factor: l.unit_factor }) : main ? unitKey(main) : "";
              return (
                <NativeSelect
                  aria-label="وحدة الشراء"
                  className="h-9 text-xs"
                  value={current}
                  options={choices.map((c) => ({ value: unitKey(c), label: `الشراء بـ ${c.label}${c.factor !== 1 ? ` (${c.factor})` : ""}` }))}
                  onChange={(v) => {
                    const c = choices.find((x) => unitKey(x) === v);
                    if (!c) return;
                    const prev = l.unit_factor ?? main?.factor ?? 1;
                    // keep the price per piece the same when switching unit
                    const price = toNum(l.price) ? String(Math.round(((toNum(l.price) / prev) * c.factor) * 10000) / 10000) : l.price;
                    update(l.key, c.main ? { unit_label: undefined, unit_factor: undefined, price } : { unit_label: c.label, unit_factor: c.factor, price });
                  }}
                />
              );
            })()}
          </div>
          <Input aria-label="الكمية" type="number" inputMode="decimal" step="any" min={0} className="h-10" value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} />
          <Input aria-label="السعر" type="number" inputMode="decimal" step="any" min={0} className="h-10" value={l.price} onChange={(e) => update(l.key, { price: e.target.value })} />
          <div className="num hidden text-right font-semibold sm:block">{money(toNum(l.qty) * toNum(l.price))}</div>
          <Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label="حذف السطر" onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>
            <Trash2 />
          </Button>
          <div className="num col-span-3 -mt-1 text-left text-xs text-muted-foreground sm:hidden">
            الإجمالي: {money(toNum(l.qty) * toNum(l.price))}
          </div>
        </div>
      ))}
      <Button type="button" variant="soft" size="sm" onClick={() => onChange([...lines, newLine()])}>
        <Plus /> إضافة {itemLabel}
      </Button>
    </div>
  );
}

export function TotalsBox({ rows }: { rows: { label: string; value: number; strong?: boolean; tone?: "danger" | "success" }[] }) {
  return (
    <div className="rounded-xl border bg-secondary/60 p-3 text-sm">
      {rows.map((r) => (
        <div key={r.label} className={`flex items-center justify-between py-1 ${r.strong ? "border-t pt-2 text-base font-extrabold" : ""}`}>
          <span className="text-muted-foreground">{r.label}</span>
          <span className={`num font-bold ${r.tone === "danger" ? "text-destructive" : r.tone === "success" ? "text-success" : ""}`}>{money(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
