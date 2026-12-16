import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMe } from "@/hooks/use-me";
import { errorMessage, useSaveRow, type Row } from "@/lib/erp/db";
import type { Module } from "@/lib/erp/permissions";
import { FormFields, defaultValues, fieldErrors, toPayload, type FieldDef } from "./form";

export type QuickKind =
  | "customers"
  | "suppliers"
  | "units"
  | "material_categories"
  | "product_categories"
  | "expense_types"
  | "materials"
  | "loan_parties"
  | "option:wood"
  | "option:model"
  | "option:shape"
  | "option:color";

type Config = { noun: string; table: string; module: Module; fields: FieldDef[]; fixed?: Row; fem?: boolean };

const nameOnly = (label = "الاسم"): FieldDef[] => [{ name: "name", label, required: true, full: true }];
const option = (noun: string, kind: string): Config => ({ noun, table: "product_options", module: "production", fields: nameOnly(noun), fixed: { kind } });

export const QUICK: Record<QuickKind, Config> = {
  customers: {
    noun: "عميل",
    table: "customers",
    module: "sales",
    fields: [
      { name: "name", label: "اسم العميل", required: true, full: true },
      { name: "phone", label: "الهاتف", type: "tel" },
      { name: "address", label: "العنوان" },
    ],
  },
  suppliers: {
    noun: "مورد",
    table: "suppliers",
    module: "purchases",
    fields: [
      { name: "name", label: "اسم المورد", required: true, full: true },
      { name: "phone", label: "الهاتف", type: "tel" },
      { name: "address", label: "العنوان" },
    ],
  },
  units: { noun: "وحدة", fem: true, table: "units", module: "purchases", fields: nameOnly("اسم الوحدة (مثال: كرتون، باكت، حبة)") },
  material_categories: { noun: "تصنيف مواد", table: "material_categories", module: "purchases", fields: nameOnly("اسم التصنيف") },
  product_categories: { noun: "نوع منتج", table: "product_categories", module: "production", fields: nameOnly("نوع المنتج (مثال: دولاب ملابس، سرير)") },
  loan_parties: { noun: "شخص", table: "loan_parties", module: "finance", fields: [{ name: "name", label: "الاسم", required: true, full: true }, { name: "phone", label: "الهاتف", type: "tel" }] },
  expense_types: { noun: "نوع مصروف", table: "expense_types", module: "finance", fields: nameOnly("نوع المصروف") },
  materials: {
    noun: "مادة",
    fem: true,
    table: "materials",
    module: "purchases",
    fields: [
      { name: "name", label: "اسم المادة", required: true, full: true },
      { name: "category_id", label: "التصنيف", type: "ref", ref: "material_categories", required: true },
      { name: "purchase_unit_id", label: "وحدة الشراء", type: "ref", ref: "units", required: true },
      { name: "usage_unit_id", label: "وحدة الاستخدام", type: "ref", ref: "units", required: true },
      { name: "conversion_factor", label: "كم وحدة استخدام في وحدة الشراء؟", type: "number", required: true, min: 0.0001, default: 1 },
      {
        name: "tracking",
        label: "طريقة الصرف",
        type: "select",
        required: true,
        default: "exact",
        options: [
          { value: "exact", label: "تُحسب بدقة لكل منتج" },
          { value: "bulk", label: "عامة تُصرف يدوياً (غراء، مسامير)" },
        ],
      },
    ],
  },
  "option:wood": option("نوع خشب", "wood"),
  "option:model": option("صنف / موديل", "model"),
  "option:shape": option("شكل", "shape"),
  "option:color": option("لون", "color"),
};

/**
 * Small "+ جديد" button beside a picker: adds the record without leaving the current
 * screen, then hands back the new row so the picker selects it.
 */
export function QuickAddButton({ kind, onCreated, className }: { kind: QuickKind; onCreated: (row: Row) => void; className?: string }) {
  const cfg = QUICK[kind];
  const { can } = useMe();
  const save = useSaveRow(cfg.table);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Row>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!can(cfg.module)) return null;

  function start() {
    setValues(defaultValues(cfg.fields));
    setErrors({});
    setOpen(true);
  }
  function submit() {
    const errs = fieldErrors(cfg.fields, values);
    if (Object.keys(errs).length) return setErrors(errs);
    const payload = { ...toPayload(cfg.fields, values), ...(cfg.fixed ?? {}) };
    if (typeof payload.name === "string") payload.name = payload.name.trim();
    save.mutate(payload, {
      onSuccess: (row) => {
        setOpen(false);
        if (row && typeof row === "object" && "id" in row) {
          toast.success(`تمت إضافة ${cfg.noun}: ${payload.name}`);
          onCreated(row as Row);
        } else {
          toast.success(`حُفظ ${cfg.noun} على الجهاز — سيظهر في القائمة بعد المزامنة`);
        }
      },
      onError: (e) => {
        const msg = errorMessage(e);
        toast.error(/duplicate|23505|unique/i.test(msg) ? `هذا الاسم موجود مسبقاً — اختره من القائمة` : msg);
      },
    });
  }

  return (
    <>
      <Button type="button" variant="link" size="sm" className={className ?? "h-auto p-0 text-xs font-bold"} onClick={start}>
        <Plus className="size-3.5" /> {cfg.noun} {cfg.fem ? "جديدة" : "جديد"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-right">إضافة {cfg.noun} {cfg.fem ? "جديدة" : "جديد"}</DialogTitle>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              submit();
            }}
          >
            <FormFields fields={cfg.fields} values={values} errors={errors} onChange={(n, v) => setValues((x) => ({ ...x, [n]: v }))} />
            <DialogFooter className="mt-4 gap-2 sm:justify-start">
              <Button type="submit" disabled={save.isPending}>{save.isPending ? "جارٍ الإضافة…" : "إضافة واختيار"}</Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>إلغاء</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
