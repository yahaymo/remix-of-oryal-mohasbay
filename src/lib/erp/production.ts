import { toNum } from "./format";
import type { Row } from "./db";
import { stageDepartment, type Department } from "./stages";

export const PRODUCTION_PATHS = [
  { value: "direct", label: "تصنيع مباشر من المواد الأولية" },
  { value: "assembly", label: "تجميع من قطع نصف مصنعة" },
];

export const isFinished = (product: Row) => product.kind === "finished";
export const isSemiFinished = (product: Row) => product.kind === "semi";
/** Base product = name + model, no color. Colored finished products point to their base. */
export const isBaseProduct = (product: Row) => !product.base_product_id;
export const isColorVariant = (product: Row) => !!product.base_product_id;
/** Only colored finished products (output of painting) are sold. */
export const isSellable = (product: Row) => isFinished(product) && isColorVariant(product) && product.active !== false;
/** Carpentry orders are opened on base products (finished or semi); assembly needs a finished base product. */
export const isCarpentryTarget = (product: Row, path: string) =>
  product.active !== false && isBaseProduct(product) && (path !== "assembly" || isFinished(product));

/** «اسم الصنف - الموديل - اللون» — empty parts are skipped (mirrors product_variant_name in the database). */
export function variantName(name: unknown, model?: unknown, color?: unknown): string {
  return [name, model, color]
    .map((x) => String(x ?? "").trim())
    .filter(Boolean)
    .join(" - ");
}

/** «اسم الصنف - الموديل» label for a base product. */
export const baseLabel = (p: Row | undefined) => (p ? variantName(p.name, p.model) : "—");

/** A painting order may take at most the ready-for-painting balance (partial painting allowed). */
export function paintQtyError(qty: unknown, available: unknown): string | null {
  const q = toNum(qty);
  if (q <= 0) return "الكمية يجب أن تكون أكبر من صفر";
  if (q > toNum(available) + 0.0005) return `الكمية أكبر من الرصيد الجاهز للدهان (المتاح: ${+toNum(available).toFixed(3)})`;
  return null;
}

/** Completed quantity must be positive and not exceed the order quantity. */
export function completionQtyError(done: unknown, orderQty: unknown): string | null {
  const d = toNum(done);
  if (d <= 0) return "أدخل الكمية المنجزة";
  if (d > toNum(orderQty) + 0.0005) return `الكمية المنجزة أكبر من كمية الأمر (${+toNum(orderQty).toFixed(3)})`;
  return null;
}

/** Materials without a stage fit any department; otherwise their stage decides. */
export function materialFitsDepartment(material: Row | undefined, department: Department): boolean {
  if (!material) return false;
  const d = stageDepartment(material.stage);
  return d === null || d === department;
}

export type StageBalances = { inCarpentry: number; ready: number; inPainting: number; finished: number };

/** Totals of the four tracked states. `finishedRows` are stock rows of colored products. */
export function stageBalanceTotals(stageRows: Row[], finishedRows: Row[]): StageBalances {
  return {
    inCarpentry: stageRows.reduce((a, r) => a + toNum(r.in_carpentry), 0),
    ready: stageRows.reduce((a, r) => a + Math.max(0, toNum(r.ready_for_paint)), 0),
    inPainting: stageRows.reduce((a, r) => a + toNum(r.in_painting), 0),
    finished: finishedRows.reduce((a, r) => a + Math.max(0, toNum(r.stock)), 0),
  };
}

/** Cost of one finished colored piece = carpentry stage + painting stage (+ labor/overhead defined on the product). */
export function finishedPieceCost(carpentryUnit: unknown, paintingUnit: unknown, otherUnit: unknown = 0): number {
  return toNum(carpentryUnit) + toNum(paintingUnit) + toNum(otherUnit);
}

export function assemblyRequirements(lines: Row[], count: unknown, stock: Row[], branch: string): (Row & { component_id: string; required: number; available: number })[] {
  return lines.map((l) => ({
    ...l,
    component_id: String(l.component_id),
    required: toNum(l.qty) * toNum(count),
    available: toNum(stock.find((s) => s.product_id === l.component_id && (s.branch_id ?? "") === branch)?.stock),
  }));
}

export function assemblyLineError(lines: { component_id: string; qty: string }[]): string | null {
  if (lines.some((l) => !l.component_id || toNum(l.qty) <= 0)) return "كل قطعة تحتاج اسماً وكمية أكبر من صفر";
  if (new Set(lines.map((l) => l.component_id)).size !== lines.length) return "القطعة مكررة في مكونات التجميع";
  return null;
}
