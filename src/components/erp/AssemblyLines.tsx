import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "./kit";
import { money, toNum } from "@/lib/erp/format";
import { isSemiFinished } from "@/lib/erp/production";
import type { Row } from "@/lib/erp/db";

export type AssemblyLine = { key: string; component_id: string; qty: string };

export function AssemblyLines({ lines, onChange, products, costs, disabled }: {
  lines: AssemblyLine[]; onChange: (lines: AssemblyLine[]) => void; products: Row[]; costs: Row[]; disabled: boolean;
}) {
  return <section className="space-y-3">
    <h3 className="font-bold">قطع التجميع لكل وحدة</h3>
    {lines.map((line, i) => <div key={line.key} className="grid grid-cols-[1fr_90px_36px] items-center gap-2 border-b pb-3">
      <NativeSelect aria-label={`قطعة التجميع ${i + 1}`} value={line.component_id} disabled={disabled} placeholder="اختر القطعة النصف مصنعة" options={products.filter((p) => isSemiFinished(p) && (p.active !== false || p.id === line.component_id)).map((p) => ({ value: p.id, label: p.name }))} onChange={(v) => onChange(lines.map((l) => l.key === line.key ? { ...l, component_id: v } : l))} />
      <Input aria-label={`كمية القطعة ${i + 1}`} type="number" min={0.001} step="any" value={line.qty} disabled={disabled} onChange={(e) => onChange(lines.map((l) => l.key === line.key ? { ...l, qty: e.target.value } : l))} />
      <Button variant="ghost" size="icon" aria-label="حذف قطعة التجميع" disabled={disabled} onClick={() => onChange(lines.filter((l) => l.key !== line.key))}><Trash2 /></Button>
      <span className="num col-span-3 text-xs text-muted-foreground">{money(toNum(line.qty) * toNum(costs.find((c) => c.id === line.component_id)?.unit_cost))}</span>
    </div>)}
    {!disabled && <Button variant="soft" size="sm" onClick={() => onChange([...lines, { key: crypto.randomUUID(), component_id: "", qty: "1" }])}><Plus /> إضافة قطعة</Button>}
  </section>;
}