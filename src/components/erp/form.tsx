import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useRows, type Row } from "@/lib/erp/db";
import { toNum } from "@/lib/erp/format";
import { NativeSelect } from "./kit";
import { ImagePicker } from "./ItemImage";
import { fieldErrors } from "@/lib/erp/validation";
import { AlertCircle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuickAddButton, type QuickKind } from "./QuickAdd";
import { parsePacks, type Pack } from "@/lib/erp/packs";

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "select" | "ref" | "switch" | "tel" | "image" | "packs";
  /** Show a "+ new" button that adds a record to the ref table without leaving the form. */
  quickAdd?: QuickKind;
  required?: boolean;
  options?: { value: string; label: string }[];
  ref?: string;
  refSelect?: string;
  refFormat?: (r: Row) => string;
  refFilter?: (r: Row, values: Row) => boolean;
  refOrder?: string;
  refValue?: string;
  default?: unknown | (() => unknown);
  min?: number;
  max?: number;
  step?: string;
  help?: ReactNode;
  full?: boolean;
  placeholder?: string;
  show?: (values: Row) => boolean;
  disabled?: (values: Row) => boolean;
};

export function defaultValues(fields: FieldDef[]): Row {
  const out: Row = {};
  for (const f of fields) {
    const d = typeof f.default === "function" ? (f.default as () => unknown)() : f.default;
    out[f.name] = d ?? (f.type === "switch" ? true : f.type === "packs" ? [] : "");
  }
  return out;
}

export function validate(fields: FieldDef[], values: Row): string | null {
  return Object.values(fieldErrors(fields, values))[0] ?? null;
}

export { fieldErrors };

/** Keep only declared fields, convert numbers, empty -> null. */
export function toPayload(fields: FieldDef[], values: Row): Row {
  const out: Row = {};
  for (const f of fields) {
    if (f.show && !f.show(values)) {
      out[f.name] = f.type === "number" ? 0 : null;
      continue;
    }
    const v = values[f.name];
    if (f.type === "number") out[f.name] = v === "" || v === null || v === undefined ? 0 : toNum(v);
    else if (f.type === "switch") out[f.name] = !!v;
    else if (f.type === "packs") out[f.name] = parsePacks(v);
    else out[f.name] = v === "" || v === undefined ? null : v;
  }
  return out;
}

export function RefSelect({
  table,
  value,
  onChange,
  select = "id,name",
  format,
  filter,
  order = "name",
  placeholder = "اختر…",
  id,
  disabled,
  valueKey = "id",
}: {
  table: string;
  value: string;
  onChange: (v: string) => void;
  select?: string;
  format?: (r: Row) => string;
  filter?: (r: Row) => boolean;
  order?: string;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  valueKey?: string;
}) {
  const q = useRows(table, { select, order, ascending: true });
  const seen = new Set<string>();
  const rows = (q.data ?? [])
    .filter((r) => (filter ? filter(r) : true) || (r[valueKey] === value && r.active === false))
    .filter((r) => (seen.has(r[valueKey]) ? false : (seen.add(r[valueKey]), true)));
  return (
    <NativeSelect
      id={id}
      disabled={disabled}
      value={value ?? ""}
      onChange={onChange}
      placeholder={q.isLoading ? "جارٍ التحميل…" : placeholder}
      options={rows.map((r) => ({ value: r[valueKey], label: format ? format(r) : r.name }))}
    />
  );
}

export function FormFields({
  fields,
  values,
  onChange,
  errors = {},
}: {
  fields: FieldDef[];
  values: Row;
  onChange: (name: string, v: unknown) => void;
  errors?: Record<string, string>;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map((f) => {
        if (f.show && !f.show(values)) return null;
        const id = `f-${f.name}`;
        const v = values[f.name] ?? "";
        const disabled = f.disabled?.(values);
        const err = errors[f.name];
        let control: ReactNode;
        switch (f.type) {
          case "packs":
            control = <PacksEditor value={v} disabled={disabled} onChange={(x) => onChange(f.name, x)} />;
            break;
          case "image":
            control = <ImagePicker id={id} value={String(v)} disabled={disabled} onChange={(x) => onChange(f.name, x)} />;
            break;
          case "textarea":
            control = <Textarea id={id} value={v} rows={2} placeholder={f.placeholder} onChange={(e) => onChange(f.name, e.target.value)} />;
            break;
          case "select":
            control = (
              <NativeSelect id={id} value={String(v)} disabled={disabled} onChange={(x) => onChange(f.name, x)} options={f.options ?? []} placeholder={f.required ? undefined : "—"} />
            );
            break;
          case "ref":
            control = (
              <RefSelect
                id={id}
                table={f.ref!}
                select={f.refSelect}
                format={f.refFormat}
                order={f.refOrder}
                valueKey={f.refValue}
                filter={f.refFilter ? (r) => f.refFilter!(r, values) : undefined}
                value={String(v)}
                disabled={disabled}
                onChange={(x) => onChange(f.name, x)}
              />
            );
            break;
          case "switch":
            control = (
              <div className="flex h-10 items-center">
                <Switch id={id} checked={!!values[f.name]} onCheckedChange={(c) => onChange(f.name, c)} />
              </div>
            );
            break;
          default:
            control = (
              <Input
                id={id}
                type={f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "tel" ? "tel" : "text"}
                inputMode={f.type === "number" ? "decimal" : undefined}
                step={f.type === "number" ? f.step ?? "any" : undefined}
                min={f.min}
                max={f.max}
                value={v}
                disabled={disabled}
                placeholder={f.placeholder}
                className="h-10"
                onChange={(e) => onChange(f.name, e.target.value)}
              />
            );
        }
        return (
          <div
            key={f.name}
            data-invalid={err ? "true" : undefined}
            aria-invalid={err ? true : undefined}
            className={cn("field-wrap space-y-1.5", (f.full || f.type === "textarea" || f.type === "image" || f.type === "packs") && "sm:col-span-2")}
          >
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={id} className="text-sm font-semibold">
                {f.label}
                {f.required && <span className="text-destructive"> *</span>}
              </Label>
              {f.quickAdd && !disabled && <QuickAddButton kind={f.quickAdd} onCreated={(row) => onChange(f.name, row[f.refValue ?? "id"])} />}
            </div>
            {control}
            {err ? (
              <p role="alert" className="flex items-center gap-1 text-xs font-semibold text-destructive">
                <AlertCircle className="size-3.5 shrink-0" /> {err}
              </p>
            ) : (
              f.help && <p className="text-xs text-muted-foreground">{f.help}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Extra purchase packages for a material, each counted in usage units (e.g. باكت = 12 حبة). */
function PacksEditor({ value, onChange, disabled }: { value: unknown; onChange: (v: Pack[] | Row[]) => void; disabled?: boolean }) {
  const rows: Row[] = Array.isArray(value) ? value : [];
  const set = (i: number, patch: Row) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-2">
      {rows.length === 0 && <p className="text-xs text-muted-foreground">لا توجد عبوات إضافية. أضف مثلاً «باكت» إذا كنت تشتري أحياناً بالباكت.</p>}
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input aria-label="اسم العبوة" placeholder="اسم العبوة (باكت)" className="h-10 flex-1" disabled={disabled} value={String(r.name ?? "")} onChange={(e) => set(i, { name: e.target.value })} />
          <span className="text-xs text-muted-foreground">=</span>
          <Input aria-label="المحتوى بوحدة الاستخدام" type="number" inputMode="decimal" min={0} step="any" placeholder="12" className="h-10 w-24" disabled={disabled} value={String(r.factor ?? "")} onChange={(e) => set(i, { factor: e.target.value === "" ? "" : Number(e.target.value) })} />
          <span className="text-xs text-muted-foreground">وحدة استخدام</span>
          {!disabled && (
            <Button type="button" variant="ghost" size="icon" className="size-9 text-destructive" aria-label="حذف العبوة" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          )}
        </div>
      ))}
      {!disabled && (
        <Button type="button" variant="soft" size="sm" onClick={() => onChange([...rows, { name: "", factor: "" }])}>
          <Plus /> إضافة عبوة
        </Button>
      )}
    </div>
  );
}
