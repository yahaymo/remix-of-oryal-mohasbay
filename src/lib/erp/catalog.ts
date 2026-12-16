// Product identity: base product = «اسم الصنف» + «الموديل» (+ optional size); color is set in the painting step,
// which produces the colored finished product «الصنف - الموديل - اللون».

export type RankDim = "product" | "base" | "model" | "color";
export const RANK_DIMS: { value: RankDim; label: string }[] = [
  { value: "product", label: "المنتج باللون" },
  { value: "base", label: "الصنف" },
  { value: "model", label: "الموديل / الشكل" },
  { value: "color", label: "اللون" },
];

type SaleLine = { product_id: string; product_name?: string | null; qty: unknown; line_total: unknown; invoice_id?: string };
type ProductInfo = { id: string; name?: string | null; base_product_id?: string | null; model?: string | null; color?: string | null };

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Groups sold lines by one dimension; best sellers (by quantity) first. */
export function rankSales(
  lines: SaleLine[],
  products: Map<string, ProductInfo>,
  dim: RankDim,
): { id: string; label: string; qty: number; total: number; invoices: number }[] {
  const out = new Map<string, { id: string; label: string; qty: number; total: number; inv: Set<string> }>();
  for (const l of lines) {
    const p = products.get(l.product_id);
    let key: string;
    let label: string;
    if (dim === "product") {
      key = l.product_id;
      label = p?.name ?? l.product_name ?? "—";
    } else if (dim === "base") {
      key = p?.base_product_id ?? l.product_id;
      const b = products.get(key);
      label = b ? [b.name, b.model].filter(Boolean).join(" - ") : p?.name ?? l.product_name ?? "—";
    } else {
      const v = String(p?.[dim] ?? "").trim();
      key = v;
      label = v || "غير محدد";
    }
    const g = out.get(key) ?? { id: key || "-", label, qty: 0, total: 0, inv: new Set<string>() };
    g.qty += n(l.qty);
    g.total += n(l.line_total);
    if (l.invoice_id) g.inv.add(l.invoice_id);
    out.set(key, g);
  }
  return [...out.values()]
    .map((g) => ({ id: g.id, label: g.label, qty: g.qty, total: g.total, invoices: g.inv.size }))
    .sort((a, b) => b.qty - a.qty || b.total - a.total);
}
