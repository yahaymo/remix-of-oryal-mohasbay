// Material packaging: stock is counted in the usage unit (e.g. حبة); a material can be
// bought in its main purchase unit (conversion_factor usage units each) or in extra packs.
export type Pack = { name: string; factor: number };
export type UnitChoice = { label: string; factor: number; main?: boolean };

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function parsePacks(v: unknown): Pack[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((p) => ({ name: String(p?.name ?? "").trim(), factor: num(p?.factor) }))
    .filter((p) => p.name && p.factor > 0);
}

/** Units a purchase line can use: the main purchase unit, the usage unit, then extra packs. */
export function unitChoices(m: { conversion_factor?: unknown; packs?: unknown }, purchaseUnit: string, usageUnit: string): UnitChoice[] {
  const cf = num(m.conversion_factor) || 1;
  const out: UnitChoice[] = [{ label: purchaseUnit || "وحدة الشراء", factor: cf, main: true }];
  const add = (c: UnitChoice) => {
    if (!out.some((x) => x.label === c.label && Math.abs(x.factor - c.factor) < 1e-9)) out.push(c);
  };
  for (const p of parsePacks(m.packs)) add({ label: p.name, factor: p.factor });
  if (usageUnit && cf !== 1) add({ label: usageUnit, factor: 1 });
  return out;
}

/** Purchase-unit quantity and price for a line typed in another unit (mirrors save_purchase_invoice). */
export function toPurchaseUnits(enteredQty: number, enteredPrice: number, factor: number, conversionFactor: number) {
  const qty = (enteredQty * factor) / (conversionFactor || 1);
  return { qty, price: qty ? (enteredQty * enteredPrice) / qty : 0 };
}

/** «2 كرتون + 3 باكت + 5 حبة» for a quantity in usage units. */
export function packBreakdown(usageQty: number, levels: UnitChoice[], usageUnit: string): string {
  const round = (x: number) => Math.round(x * 1000) / 1000;
  let rest = Math.abs(usageQty);
  const sign = usageQty < -1e-9 ? "−" : "";
  const parts: string[] = [];
  const sorted = [...levels].filter((l) => l.factor > 1).sort((a, b) => b.factor - a.factor);
  for (const l of sorted) {
    const count = Math.floor(rest / l.factor + 1e-9);
    if (count > 0) {
      parts.push(`${count} ${l.label}`);
      rest = round(rest - count * l.factor);
    }
  }
  if (rest > 1e-9 || parts.length === 0) parts.push(`${round(rest)} ${usageUnit}`);
  return sign + parts.join(" + ");
}
