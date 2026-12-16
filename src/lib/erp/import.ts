// Pure planning for Excel imports of materials and products. Reads parsed sheet
// cells, matches rows to existing records (by code, then by name) and decides
// per row: new, update or error. Empty cells never overwrite existing data.
import { STAGES } from "./labels";
import { normalizeStage, stageDepartment } from "./stages";

export type Cell = string | number | boolean | Date | null | undefined;
export type Rec = Record<string, any>;

type Kind = "text" | "number" | "bool";
export type ColSpec = { key: string; label: string; aliases?: string[]; kind?: Kind; help?: string; example?: string | number };

// ---------- value parsing ----------

const DIGITS: Record<string, string> = {};
"٠١٢٣٤٥٦٧٨٩".split("").forEach((d, i) => (DIGITS[d] = String(i)));
"۰۱۲۳۴۵۶۷۸۹".split("").forEach((d, i) => (DIGITS[d] = String(i)));

export function cellText(v: Cell): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).replace(/\s+/g, " ").trim();
}

/** Comparison key: trims, collapses spaces, ignores case, alef/yaa variants and tatweel. */
export function nameKey(v: Cell): string {
  return cellText(v)
    .toLowerCase()
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ـ/g, "");
}

/** null = empty cell, NaN = not a number. Accepts Arabic digits and thousands separators. */
export function parseNumber(v: Cell): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (typeof v === "boolean" || v instanceof Date) return NaN;
  const s = v
    .trim()
    .replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d] ?? d)
    .replace(/٫/g, ".")
    .replace(/[٬,\s]/g, "");
  if (s === "") return null;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

const TRUE_WORDS = ["نعم", "فعال", "فعّال", "نشط", "مفعل", "true", "yes", "1"].map(nameKey);
const FALSE_WORDS = ["لا", "موقوف", "غير فعال", "متوقف", "false", "no", "0"].map(nameKey);

export function parseBool(v: Cell): boolean | null | undefined {
  if (v == null || v === "") return null;
  if (typeof v === "boolean") return v;
  const k = nameKey(v);
  if (TRUE_WORDS.includes(k)) return true;
  if (FALSE_WORDS.includes(k)) return false;
  return undefined; // invalid
}

// ---------- sheet reading ----------

const headerKey = (v: Cell) => nameKey(cellText(v).replace(/\*/g, "").replace(/\(.*?\)/g, ""));

export type SheetRow = { line: number; cells: Record<string, Cell> };
export type Table = { rows: SheetRow[]; found: string[] };

/** Finds the header row (within the first 5 rows) that has `mustHave`, and maps columns by label/aliases. */
export function readTable(data: Cell[][], cols: ColSpec[], mustHave: string[]): Table | null {
  for (let h = 0; h < Math.min(5, data.length); h++) {
    const header = (data[h] ?? []).map(headerKey);
    const index: Record<string, number> = {};
    for (const c of cols) {
      const names = [c.label, ...(c.aliases ?? [])].map(headerKey);
      const at = header.findIndex((x) => x !== "" && names.includes(x));
      if (at >= 0) index[c.key] = at;
    }
    if (!mustHave.every((k) => k in index)) continue;
    const rows: SheetRow[] = [];
    for (let r = h + 1; r < data.length; r++) {
      const line = data[r] ?? [];
      if (line.every((v) => cellText(v) === "")) continue;
      const cells: Record<string, Cell> = {};
      for (const [k, i] of Object.entries(index)) cells[k] = line[i];
      rows.push({ line: r + 1, cells });
    }
    return { rows, found: Object.keys(index) };
  }
  return null;
}

// ---------- column definitions ----------

export const MATERIAL_COLUMNS: ColSpec[] = [
  { key: "code", label: "الكود", aliases: ["كود", "رمز", "code"], help: "اتركه فارغاً للمادة الجديدة" },
  { key: "name", label: "اسم المادة", aliases: ["المادة", "الاسم", "اسم", "name"], example: "لوح MDF 18 ملم" },
  { key: "category", label: "التصنيف", aliases: ["تصنيف", "الفئة", "category"], example: "أخشاب" },
  { key: "purchase_unit", label: "وحدة الشراء", aliases: ["الوحدة", "وحدة"], example: "لوح" },
  { key: "usage_unit", label: "وحدة الاستخدام", aliases: ["وحدة الاستخدام في الإنتاج"], example: "متر مربع" },
  { key: "conversion_factor", label: "معامل التحويل", aliases: ["كم وحدة استخدام في وحدة الشراء؟", "كم وحدة استخدام في وحدة الشراء", "التحويل"], kind: "number", example: 2.98 },
  { key: "unit_cost", label: "تكلفة وحدة الشراء", aliases: ["تكلفة الوحدة", "التكلفة", "سعر الشراء"], kind: "number", example: 0 },
  { key: "opening_qty", label: "الكمية الافتتاحية", aliases: ["الرصيد الافتتاحي"], kind: "number", example: 0 },
  { key: "min_qty", label: "الحد الأدنى", aliases: ["الحد الأدنى للمخزون"], kind: "number", example: 0 },
  { key: "stage", label: "مرحلة الاستخدام", aliases: ["المرحلة", "مرحلة الاستخدام في الإنتاج"], example: "النجارة" },
  { key: "location", label: "الموقع", aliases: ["المخزن", "الموقع / المخزن"] },
  { key: "notes", label: "ملاحظات", aliases: ["ملاحظة"] },
  { key: "active", label: "فعال", aliases: ["نشط"], kind: "bool", example: "نعم" },
];

export const PRODUCT_COLUMNS: ColSpec[] = [
  { key: "code", label: "الكود", aliases: ["كود", "رمز", "code"], help: "اتركه فارغاً للمنتج الجديد" },
  { key: "name", label: "اسم المنتج", aliases: ["المنتج", "الاسم", "اسم", "name"], example: "غرفة نوم كلاسيك" },
  { key: "model", label: "الموديل / الشكل", aliases: ["الموديل", "الشكل", "model"] },
  { key: "size", label: "المقاس", aliases: ["مقاس"] },
  { key: "unit", label: "وحدة الإنتاج", aliases: ["الوحدة", "وحدة"], example: "طقم" },
  { key: "branch", label: "الفرع الأساسي", aliases: ["الفرع"] },
  { key: "sale_price", label: "سعر البيع", aliases: ["السعر"], kind: "number", example: 0 },
  { key: "labor_cost", label: "تكلفة العمالة للوحدة", aliases: ["تكلفة العمالة", "العمالة", "الأجور"], kind: "number", example: 0 },
  { key: "overhead_cost", label: "مصروف صناعي للوحدة", aliases: ["مصروف صناعي", "مصاريف صناعية"], kind: "number", example: 0 },
  { key: "other_cost", label: "تكلفة أخرى للوحدة", aliases: ["تكلفة أخرى", "تكاليف أخرى"], kind: "number", example: 0 },
  { key: "notes", label: "ملاحظات", aliases: ["ملاحظة"] },
  { key: "active", label: "فعال", aliases: ["نشط"], kind: "bool", example: "نعم" },
];

export const BOM_COLUMNS: ColSpec[] = [
  { key: "product", label: "اسم المنتج", aliases: ["المنتج", "كود المنتج"], example: "غرفة نوم كلاسيك" },
  { key: "material", label: "اسم المادة", aliases: ["المادة", "المكون", "كود المادة"], example: "لوح MDF 18 ملم" },
  { key: "qty", label: "الكمية", aliases: ["الكمية للوحدة", "الكمية بوحدة الاستخدام"], kind: "number", example: 3.5 },
  { key: "stage", label: "المرحلة", aliases: ["مرحلة"], example: "النجارة" },
];

const PRODUCT_KIND_WORDS: Record<string, string> = Object.fromEntries(
  [
    ["منتج تام", "finished"], ["تام", "finished"], ["جاهز", "finished"], ["finished", "finished"],
    ["نصف مصنع", "semi"], ["نصف مصنعة", "semi"], ["semi", "semi"],
  ].map(([k, v]) => [nameKey(k), v]),
);
export const PRODUCT_UNITS = ["قطعة", "طقم"];

// ---------- planning ----------

export type PlanRow = {
  line: number;
  name: string;
  action: "new" | "update" | "error";
  errors: string[];
  id?: string;
  /** Direct column values to write. */
  values: Rec;
  /** Lookup names to resolve to ids after missing lookups are created: column → name. */
  pending: Record<string, string>;
  /** Products only: full BOM to save, and whether it came from the file. */
  lines?: { material_id: string; qty: number; stage: string | null }[];
  bomFromFile?: boolean;
};

export type Plan = { rows: PlanRow[]; newLookups: Record<string, string[]> };

/** Index of existing records by code and name key. */
function finder(rows: Rec[]) {
  const byCode = new Map<string, Rec>();
  const byName = new Map<string, Rec>();
  for (const r of rows) {
    if (r.code) byCode.set(nameKey(r.code), r);
    if (r.name && !byName.has(nameKey(r.name))) byName.set(nameKey(r.name), r);
  }
  return (code: Cell, name: Cell): Rec | undefined =>
    (cellText(code) ? byCode.get(nameKey(code)) : undefined) ?? (cellText(name) ? byName.get(nameKey(name)) : undefined);
}

function stageValue(v: Cell, errors: string[]): string | null | undefined {
  const t = cellText(v);
  if (!t) return undefined;
  const s = STAGES.find((x) => nameKey(x.value) === nameKey(normalizeStage(t) ?? t));
  if (!s) {
    errors.push(`المرحلة «${t}» غير معروفة (المتاح: ${STAGES.map((x) => x.value).join("، ")})`);
    return undefined;
  }
  return s.value;
}

function numberInto(out: Rec, key: string, v: Cell, label: string, errors: string[], min = 0) {
  const n = parseNumber(v);
  if (n === null) return;
  if (Number.isNaN(n)) errors.push(`«${label}» يجب أن يكون رقماً`);
  else if (n < min) errors.push(min > 0 ? `«${label}» يجب أن يكون أكبر من صفر` : `«${label}» لا يمكن أن يكون سالباً`);
  else out[key] = n;
}

function boolInto(out: Rec, v: Cell, errors: string[]) {
  const b = parseBool(v);
  if (b === undefined) errors.push("«فعال» اكتب نعم أو لا");
  else if (b !== null) out.active = b;
}

/** Resolves a lookup name to an existing id, or records it as pending (to be created). */
function lookupInto(row: PlanRow, col: string, v: Cell, existing: Map<string, string>, created: Map<string, string>) {
  const t = cellText(v);
  if (!t) return;
  const id = existing.get(nameKey(t));
  if (id) row.values[col] = id;
  else {
    row.pending[col] = t;
    if (!created.has(nameKey(t))) created.set(nameKey(t), t);
  }
}

const nameMap = (rows: Rec[]) => new Map(rows.filter((r) => r.name).map((r) => [nameKey(r.name), String(r.id)]));

function finish(row: PlanRow): PlanRow {
  if (row.errors.length) row.action = "error";
  return row;
}

export function planMaterials(table: Table, ctx: { materials: Rec[]; categories: Rec[]; units: Rec[] }): Plan {
  const find = finder(ctx.materials);
  const cats = nameMap(ctx.categories);
  const units = nameMap(ctx.units);
  const newCats = new Map<string, string>();
  const newUnits = new Map<string, string>();
  const seen = new Set<string>();
  const rows: PlanRow[] = [];

  for (const { line, cells: c } of table.rows) {
    const name = cellText(c.name);
    const existing = find(c.code, c.name);
    const row: PlanRow = { line, name: name || cellText(existing?.name), action: existing ? "update" : "new", errors: [], values: {}, pending: {} };
    if (existing) row.id = String(existing.id);
    if (existing && !cellText(c.code)) row.errors.push("اسم المادة موجود مسبقاً — أدخل الكود فقط إذا كنت تقصد تعديل المادة الموجودة");
    if (!name && !existing) row.errors.push("اسم المادة مطلوب");
    if (cellText(c.code) && !existing) row.errors.push(`لا توجد مادة بالكود «${cellText(c.code)}» — اترك الكود فارغاً للمادة الجديدة`);
    const key = row.id ?? nameKey(name);
    if (key && seen.has(key)) row.errors.push("المادة مكررة في الملف");
    seen.add(key);

    if (name) row.values.name = name;
    lookupInto(row, "category_id", c.category, cats, newCats);
    lookupInto(row, "purchase_unit_id", c.purchase_unit, units, newUnits);
    lookupInto(row, "usage_unit_id", cellText(c.usage_unit) ? c.usage_unit : existing ? undefined : c.purchase_unit, units, newUnits);
    numberInto(row.values, "conversion_factor", c.conversion_factor, "معامل التحويل", row.errors, 0.0001);
    numberInto(row.values, "unit_cost", c.unit_cost, "تكلفة وحدة الشراء", row.errors);
    numberInto(row.values, "opening_qty", c.opening_qty, "الكمية الافتتاحية", row.errors);
    numberInto(row.values, "min_qty", c.min_qty, "الحد الأدنى", row.errors);
    const stage = stageValue(c.stage, row.errors);
    if (stage !== undefined) row.values.stage = stage;
    for (const k of ["location", "notes"]) if (cellText(c[k])) row.values[k] = cellText(c[k]);
    boolInto(row.values, c.active, row.errors);

    if (!existing) {
      if (!cellText(c.category)) row.errors.push("التصنيف مطلوب للمادة الجديدة");
      if (!cellText(c.purchase_unit)) row.errors.push("وحدة الشراء مطلوبة للمادة الجديدة");
    }
    rows.push(finish(row));
  }
  return { rows, newLookups: { material_categories: neededLookups(rows, ["category_id"], newCats), units: neededLookups(rows, ["purchase_unit_id", "usage_unit_id"], newUnits) } };
}

/** Only create lookups that a valid row actually uses. */
function neededLookups(rows: PlanRow[], cols: string[], names: Map<string, string>): string[] {
  const used = new Set(rows.filter((r) => r.action !== "error").flatMap((r) => cols.map((c) => r.pending[c]).filter(Boolean).map((n) => nameKey(n))));
  return [...names.entries()].filter(([k]) => used.has(k)).map(([, v]) => v);
}

const PRODUCT_FIELDS = ["name", "model", "kind", "category_id", "size", "unit", "branch_id", "sale_price", "labor_cost", "overhead_cost", "other_cost", "notes", "active", "image_url", "wood", "shape", "color", "base_product_id"];

export function planProducts(
  products: Table | null,
  bom: Table | null,
  ctx: { products: Rec[]; categories: Rec[]; branches: Rec[]; materials: Rec[]; bomLines: Rec[] },
): Plan {
  const find = finder(ctx.products);
  const findMaterial = finder(ctx.materials);
  const cats = nameMap(ctx.categories);
  const branches = nameMap(ctx.branches);
  const newCats = new Map<string, string>();
  const rows: PlanRow[] = [];
  const byKey = new Map<string, PlanRow>(); // product id or new-name key → row
  const keyOf = (existing: Rec | undefined, name: string) => (existing ? `id:${existing.id}` : `new:${nameKey(name)}`);

  for (const { line, cells: c } of products?.rows ?? []) {
    const name = cellText(c.name);
    const existing = find(c.code, c.name);
    const row: PlanRow = { line, name: name || cellText(existing?.name), action: existing ? "update" : "new", errors: [], values: {}, pending: {} };
    if (existing) {
      row.id = String(existing.id);
      for (const f of PRODUCT_FIELDS) row.values[f] = existing[f] ?? null;
    } else {
      Object.assign(row.values, { kind: "finished", unit: "قطعة", active: true });
    }
    if (!name && !existing) row.errors.push("اسم المنتج مطلوب");
    if (existing && !cellText(c.code)) row.errors.push("اسم المنتج موجود مسبقاً — أدخل الكود فقط إذا كنت تقصد تعديل المنتج الموجود");
    if (existing?.base_product_id) row.errors.push("استيراد المنتجات الأساسية فقط؛ عدّل المنتج الملوّن من شاشة المنتجات التامة باللون");
    if (cellText(c.code) && !existing) row.errors.push(`لا يوجد منتج بالكود «${cellText(c.code)}» — اترك الكود فارغاً للمنتج الجديد`);
    const key = keyOf(existing, name);
    if (byKey.has(key)) row.errors.push("المنتج مكرر في الملف");
    else byKey.set(key, row);

    if (name) row.values.name = name;
    const kindText = cellText(c.kind);
    if (kindText) {
      const k = PRODUCT_KIND_WORDS[nameKey(kindText)];
      if (k) row.values.kind = k;
      else row.errors.push(`نوع المنتج «${kindText}» غير معروف (اكتب: منتج تام أو نصف مصنع)`);
    }
    const unitText = cellText(c.unit);
    if (unitText) {
      const u = PRODUCT_UNITS.find((x) => nameKey(x) === nameKey(unitText));
      if (u) row.values.unit = u;
      else row.errors.push(`وحدة الإنتاج «${unitText}» غير معروفة (اكتب: قطعة أو طقم)`);
    }
    lookupInto(row, "category_id", c.category, cats, newCats);
    const branchText = cellText(c.branch);
    if (branchText) {
      const b = branches.get(nameKey(branchText));
      if (b) row.values.branch_id = b;
      else row.errors.push(`الفرع «${branchText}» غير موجود — أضفه من شاشة الفروع أولاً`);
    }
    numberInto(row.values, "sale_price", c.sale_price, "سعر البيع", row.errors);
    numberInto(row.values, "labor_cost", c.labor_cost, "تكلفة العمالة", row.errors);
    numberInto(row.values, "overhead_cost", c.overhead_cost, "المصروف الصناعي", row.errors);
    numberInto(row.values, "other_cost", c.other_cost, "التكلفة الأخرى", row.errors);
    if (cellText(c.size)) row.values.size = cellText(c.size);
    if (cellText(c.model)) row.values.model = cellText(c.model);
    if (cellText(c.notes)) row.values.notes = cellText(c.notes);
    boolInto(row.values, c.active, row.errors);
    rows.push(row);
  }

  // Components sheet: replaces the BOM of each product it mentions.
  const fileLines = new Map<PlanRow, { material_id: string; qty: number; stage: string | null; line: number }[]>();
  for (const { line, cells: c } of bom?.rows ?? []) {
    const productText = cellText(c.product);
    if (!productText) continue;
    const existing = find(productText, productText);
    let row = byKey.get(keyOf(existing, productText)) ?? (existing ? undefined : byKey.get(`new:${nameKey(productText)}`));
    if (!row) {
      if (!existing) {
        rows.push({ line, name: productText, action: "error", errors: [`المكونات (سطر ${line}): المنتج «${productText}» غير موجود في البرنامج ولا في ورقة المنتجات`], values: {}, pending: {} });
        continue;
      }
      // Product not in the products sheet: update its components only, keep its details.
      row = { line, name: String(existing.name), action: "update", errors: [], id: String(existing.id), values: {}, pending: {} };
      for (const f of PRODUCT_FIELDS) row.values[f] = existing[f] ?? null;
      byKey.set(keyOf(existing, productText), row);
      rows.push(row);
    }
    const list = fileLines.get(row) ?? [];
    fileLines.set(row, list);
    const errs: string[] = [];
    const mat = findMaterial(c.material, c.material);
    if (!mat) errs.push(cellText(c.material) ? `المادة «${cellText(c.material)}» غير موجودة — استورد المواد أولاً` : "اسم المادة مطلوب");
    const q = parseNumber(c.qty);
    if (q === null || Number.isNaN(q) || q <= 0) errs.push("الكمية يجب أن تكون رقماً أكبر من صفر");
    const stage = stageValue(c.stage, errs) ?? null;
    if (stageDepartment(stage) === "painting" || (mat && stageDepartment(mat.stage) === "painting")) errs.push("مواد الدهان والتشطيب تُضاف إلى أمر الدهان لا إلى المنتج الأساسي");
    if (mat && list.some((l) => l.material_id === String(mat.id) && l.stage === stage)) errs.push(`المادة «${mat.name}» مكررة في نفس المرحلة`);
    if (errs.length) row.errors.push(...errs.map((e) => `المكونات (سطر ${line}): ${e}`));
    else if (mat && q) list.push({ material_id: String(mat.id), qty: q, stage, line });
  }

  for (const row of rows) {
    const fromFile = fileLines.get(row);
    if (fromFile) {
      row.lines = fromFile.map(({ material_id, qty, stage }) => ({ material_id, qty, stage }));
      row.bomFromFile = true;
    } else {
      row.lines = row.id
        ? ctx.bomLines.filter((l) => String(l.product_id) === row.id).map((l) => ({ material_id: String(l.material_id), qty: Number(l.qty), stage: l.stage ?? null }))
        : [];
      row.bomFromFile = false;
    }
    finish(row);
  }
  return { rows, newLookups: { product_categories: neededLookups(rows, ["category_id"], newCats) } };
}

export function planCounts(plan: Plan) {
  return {
    add: plan.rows.filter((r) => r.action === "new").length,
    update: plan.rows.filter((r) => r.action === "update").length,
    errors: plan.rows.filter((r) => r.action === "error").length,
  };
}
